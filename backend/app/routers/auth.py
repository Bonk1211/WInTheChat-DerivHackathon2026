"""Auth endpoints — login & register with plain-text password."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, EmailStr

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str


def _get_supabase():
    from backend.app.services.supabase_client import get_supabase
    return get_supabase()


@router.post("/login")
async def login(body: LoginRequest):
    """Look up a user by email and verify password."""
    sb = _get_supabase()

    resp = (
        sb.table("users")
        .select("id, name, email, balance, password")
        .eq("email", body.email)
        .limit(1)
        .execute()
    )

    if not resp.data:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    user = resp.data[0]

    if user["password"] != body.password:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    return {
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "balance": float(user["balance"]),
        }
    }


@router.post("/register")
async def register(body: RegisterRequest):
    """Create a new user account."""
    sb = _get_supabase()

    existing = (
        sb.table("users")
        .select("id")
        .eq("email", body.email)
        .limit(1)
        .execute()
    )

    if existing.data:
        raise HTTPException(status_code=409, detail="Email already registered")

    resp = (
        sb.table("users")
        .insert({"name": body.name, "email": body.email, "password": body.password})
        .execute()
    )

    user = resp.data[0]

    return {
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "balance": float(user["balance"]),
        }
    }


@router.get("/users")
async def list_users():
    """List all registered users (prototype convenience endpoint)."""
    sb = _get_supabase()

    resp = (
        sb.table("users")
        .select("id, name, email, balance")
        .order("created_at", desc=False)
        .limit(50)
        .execute()
    )

    return {
        "users": [
            {
                "id": u["id"],
                "name": u["name"],
                "email": u["email"],
                "balance": float(u["balance"]),
            }
            for u in (resp.data or [])
        ]
    }
