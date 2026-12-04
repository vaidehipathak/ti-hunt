from sqlalchemy.orm import Session
from app.models import Source
from app.bandit.exp3 import EXP3
from app.watchdog.cusum import CUSUMWatchdog
from app.config import settings

bandit = EXP3(gamma=0.1)
watchdog = CUSUMWatchdog(k=0.2, h=2.0)

BASELINE_FP_RATE = 0.1
RECOVERY_STREAK_REQUIRED = 3
_recovery_streaks: dict[str, int] = {}


def get_dynamic_threshold(n_sources: int) -> float:
    if n_sources <= 1:
        return settings.siem_trust_threshold
    return min(1.0, settings.siem_trust_threshold * 2 / n_sources)


def get_or_create_source(db: Session, name: str) -> Source:
    source = db.query(Source).filter(Source.name == name).first()
    if not source:
        source = Source(name=name, weight=1.0, trust_score=0.5, is_throttled=False)
        db.add(source)
        db.commit()
        db.refresh(source)
    return source


def recompute_trust_score(db: Session, source: Source):
    all_sources = db.query(Source).all()
    total_weight = sum(s.weight for s in all_sources)
    prob = bandit.get_probability(source.weight, total_weight, len(all_sources))
    source.trust_score = prob
    db.commit()


def apply_feedback(db: Session, source: Source, reward: float):
    all_sources = db.query(Source).all()
    n_sources = len(all_sources)
    total_weight = sum(s.weight for s in all_sources)
    prob = bandit.get_probability(source.weight, total_weight, n_sources)

    source.weight = bandit.update_weight(
        source.weight, prob, reward, n_sources
    )
    db.commit()

    # Recompute trust scores only (do NOT overwrite sticky CUSUM throttle flags)
    for s in db.query(Source).all():
        recompute_trust_score(db, s)

    db.refresh(source)
    threshold = get_dynamic_threshold(n_sources)

    # Raw FP indicator (1 = FP, 0 = TP) against fixed baseline p0 = 0.1
    fp = max(0.0, min(1.0, 1.0 - float(reward)))

    if source.name not in watchdog.baseline:
        watchdog.set_baseline(source.name, BASELINE_FP_RATE)

    if source.is_throttled:
        # Sticky throttle with recovery: 3 consecutive TPs while trust >= threshold
        if reward >= 1.0 and source.trust_score >= threshold:
            streak = _recovery_streaks.get(source.name, 0) + 1
            _recovery_streaks[source.name] = streak
            if streak >= RECOVERY_STREAK_REQUIRED:
                source.is_throttled = False
                _recovery_streaks[source.name] = 0
                watchdog.set_baseline(source.name, BASELINE_FP_RATE)
                db.commit()
        else:
            _recovery_streaks[source.name] = 0
    else:
        is_anomalous = watchdog.update(source.name, fp)
        if is_anomalous:
            # Keep baseline pinned at p0 = 0.1 (cusum.py sets it to value on alarm)
            watchdog.set_baseline(source.name, BASELINE_FP_RATE)
            source.is_throttled = True
            _recovery_streaks[source.name] = 0
            db.commit()