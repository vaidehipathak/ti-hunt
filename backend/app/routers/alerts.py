from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Alert, Source
from app.schemas import AlertIn, AlertOut
from app.services.source_manager import get_or_create_source, get_dynamic_threshold

router = APIRouter(prefix="/api/v1", tags=["alerts"])


@router.get("/alerts", response_model=list[AlertOut])
def list_alerts(db: Session = Depends(get_db)):
    return db.query(Alert).order_by(Alert.created_at.desc()).limit(100).all()


@router.post("/alerts", response_model=AlertOut)
def inject_alert(payload: AlertIn, db: Session = Depends(get_db)):
    source = get_or_create_source(db, payload.source_name)

    n_sources = max(1, db.query(Source).count())
    threshold = get_dynamic_threshold(n_sources)
    forwarded = (not source.is_throttled) and (source.trust_score >= threshold)

    alert = Alert(
        source_id=source.id,
        ioc_type=payload.ioc_type,
        ioc_value=payload.ioc_value,
        mitre_ttp=payload.mitre_ttp,
        forwarded_to_siem=forwarded,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert