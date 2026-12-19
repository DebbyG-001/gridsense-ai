"""Domain notes.

GridSense deliberately uses plain dicts + Pydantic schemas (app/schemas) and raw SQL
(app/database/repository.py) instead of an ORM, to keep the hackathon codebase small.
Risk levels: LOW < MEDIUM < HIGH < CRITICAL. Alert severities: warning, critical.
"""
