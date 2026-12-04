python -c "from app.database import Base, engine; import app.models; Base.metadata.drop_all(bind=engine); Base.metadata.create_all(bind=engine); print('reset ok')"
python -m simulation.harness --rounds 30
python -m ingestion.urlhaus_pull
python -m ingestion.threatfox_pull