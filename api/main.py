"""FastAPI server for ClimaCare — Every Season. Every Condition. Every You."""

from __future__ import annotations

import io
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from .aws_adapter import aws_adapter
from .data_service import data_service

app = FastAPI(
    title="ClimaCare API",
    description="Climate-driven emergency resource intelligence across 726 Indian districts.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SimulationRequest(BaseModel):
    exposure_high: float = Field(0.40, ge=0.10, le=0.80)
    exposure_medium: float = Field(0.15, ge=0.05, le=0.40)
    inventory_multiplier: float = Field(1.0, ge=1.0, le=500.0)
    coverage_scale: float = Field(1.0, ge=0.25, le=2.0)
    redistribution_policy: Literal["local_only", "same_state", "national"] = "same_state"
    state: Optional[str] = None


class SnapshotExportRequest(BaseModel):
    scope: Literal["allocations", "assessments"] = "allocations"
    state: Optional[str] = None
    resource: Optional[str] = None
    risk: Optional[str] = None
    event: Optional[str] = None
    month: Optional[int] = Field(None, ge=1, le=12)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "brand": "ClimaCare",
        "districts": data_service.total_districts,
        "aws": aws_adapter.get_status(),
    }


@app.get("/api/aws/status")
def aws_status(refresh: bool = False):
    return aws_adapter.get_status(refresh=refresh)


@app.get("/api/meta")
def get_meta():
    return data_service.get_meta()


@app.get("/api/overview")
def get_overview(
    state: Optional[str] = None,
    month: Optional[int] = Query(None, ge=1, le=12),
    risk: Optional[str] = None,
    event: Optional[str] = None,
):
    return data_service.get_overview(state=state, month=month, risk=risk, event=event)


@app.get("/api/assessments")
def get_assessments(
    state: Optional[str] = None,
    month: Optional[int] = Query(None, ge=1, le=12),
    risk: Optional[str] = None,
    event: Optional[str] = None,
    search: Optional[str] = None,
    sort_by: str = "priority",
    sort_dir: str = "desc",
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=5, le=100),
):
    return data_service.get_assessments(
        state=state,
        month=month,
        risk=risk,
        event=event,
        search=search,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )


@app.get("/api/assessments/export")
def export_assessments(
    state: Optional[str] = None,
    month: Optional[int] = Query(None, ge=1, le=12),
    risk: Optional[str] = None,
    event: Optional[str] = None,
    search: Optional[str] = None,
):
    csv_bytes = data_service.export_assessments_csv(
        state=state, month=month, risk=risk, event=event, search=search
    )
    return StreamingResponse(
        io.BytesIO(csv_bytes),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="climacare_risk_alerts_2024.csv"'},
    )


@app.get("/api/allocations")
def get_allocations(
    state: Optional[str] = None,
    resource: Optional[str] = None,
    risk: Optional[str] = None,
    event: Optional[str] = None,
    search: Optional[str] = None,
    sort_by: str = "unmet",
    sort_dir: str = "desc",
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=5, le=100),
):
    return data_service.get_allocations(
        state=state,
        resource=resource,
        risk=risk,
        event=event,
        search=search,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )


@app.get("/api/allocations/export")
def export_allocations(
    state: Optional[str] = None,
    resource: Optional[str] = None,
    risk: Optional[str] = None,
    event: Optional[str] = None,
):
    csv_bytes = data_service.export_allocations_csv(
        state=state, resource=resource, risk=risk, event=event
    )
    return StreamingResponse(
        io.BytesIO(csv_bytes),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="climacare_dispatch_plan.csv"'},
    )


@app.post("/api/simulate")
def simulate(req: SimulationRequest):
    return data_service.simulate_allocation(
        exposure_high=req.exposure_high,
        exposure_medium=req.exposure_medium,
        inventory_multiplier=req.inventory_multiplier,
        coverage_scale=req.coverage_scale,
        redistribution_policy=req.redistribution_policy,
        state_filter=req.state,
    )


@app.post("/api/aws/export-snapshot")
def export_snapshot(req: SnapshotExportRequest):
    if req.scope == "assessments":
        csv_bytes = data_service.export_assessments_csv(
            state=req.state, month=req.month, risk=req.risk, event=req.event
        )
        fname = "climacare_risk_snapshot.csv"
    else:
        csv_bytes = data_service.export_allocations_csv(
            state=req.state, resource=req.resource, risk=req.risk, event=req.event
        )
        fname = "climacare_allocation_snapshot.csv"
    return aws_adapter.export_snapshot(fname, csv_bytes)


@app.get("/api/districts")
def list_districts(search: Optional[str] = None, state: Optional[str] = None):
    return {"items": data_service.list_districts(search=search, state=state)}


@app.get("/api/visualization/districts")
def visualization_districts():
    return {"items": data_service.get_visualization_districts()}


@app.get("/api/districts/detail")
def district_detail(state: str = Query(...), district: str = Query(...)):
    detail = data_service.get_district_detail(state=state, district=district)
    if detail is None:
        raise HTTPException(status_code=404, detail="District not found for given state/district.")
    return detail


@app.get("/api/methodology")
def methodology():
    return data_service.get_methodology()
