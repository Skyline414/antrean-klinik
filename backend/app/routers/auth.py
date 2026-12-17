from fastapi import APIRouter, Depends, HTTPException, status

from app.core.database import get_db
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.models.schemas import (
    PasienLoginRequest,
    PasienRegisterRequest,
    PetugasLoginRequest,
    PetugasRegisterRequest,
    TokenResponse,
)

router = APIRouter(prefix="/api/auth", tags=["Autentikasi"])


@router.post("/pasien/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_pasien(payload: PasienRegisterRequest):
    with get_db() as db:
        existing = db.fetchone(
            "SELECT id_pasien FROM pasien WHERE email = ? OR nik = ?",
            (payload.email, payload.nik),
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Email atau NIK sudah terdaftar",
            )

        hashed = hash_password(payload.password)
        cur = db.execute(
            """INSERT INTO pasien (nama_pasien, nik, no_hp, alamat, email, password)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (
                payload.nama_pasien,
                payload.nik,
                payload.no_hp,
                payload.alamat,
                payload.email,
                hashed,
            ),
        )
        id_pasien = cur.lastrowid

    user_info = {
        "id_pasien": id_pasien,
        "nama_pasien": payload.nama_pasien,
        "nik": payload.nik,
        "no_hp": payload.no_hp,
        "email": payload.email,
    }
    token = create_access_token({"sub": str(id_pasien), "role": "pasien", "email": payload.email})
    return TokenResponse(access_token=token, role="pasien", user=user_info)


@router.post("/pasien/login", response_model=TokenResponse)
def login_pasien(payload: PasienLoginRequest):
    with get_db() as db:
        pasien = db.fetchone("SELECT * FROM pasien WHERE email = ?", (payload.email,))

    if not pasien or not verify_password(payload.password, pasien["password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email atau password salah",
        )

    user_info = {
        "id_pasien": pasien["id_pasien"],
        "nama_pasien": pasien["nama_pasien"],
        "nik": pasien["nik"],
        "no_hp": pasien["no_hp"],
        "email": pasien["email"],
    }
    token = create_access_token({"sub": str(pasien["id_pasien"]), "role": "pasien", "email": pasien["email"]})
    return TokenResponse(access_token=token, role="pasien", user=user_info)


@router.post("/petugas/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_petugas(payload: PetugasRegisterRequest):
    with get_db() as db:
        existing = db.fetchone(
            "SELECT id_petugas FROM petugas WHERE username = ?",
            (payload.username,),
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Username petugas sudah terdaftar",
            )

        hashed = hash_password(payload.password)
        cur = db.execute(
            """INSERT INTO petugas (nama_petugas, username, password, no_hp)
               VALUES (?, ?, ?, ?)""",
            (payload.nama_petugas, payload.username, hashed, payload.no_hp),
        )
        id_petugas = cur.lastrowid

    user_info = {
        "id_petugas": id_petugas,
        "nama_petugas": payload.nama_petugas,
        "username": payload.username,
        "no_hp": payload.no_hp,
    }
    token = create_access_token({"sub": str(id_petugas), "role": "petugas", "username": payload.username})
    return TokenResponse(access_token=token, role="petugas", user=user_info)


@router.post("/petugas/login", response_model=TokenResponse)
def login_petugas(payload: PetugasLoginRequest):
    with get_db() as db:
        petugas = db.fetchone("SELECT * FROM petugas WHERE username = ?", (payload.username,))

    if not petugas or not verify_password(payload.password, petugas["password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Username atau password salah",
        )

    user_info = {
        "id_petugas": petugas["id_petugas"],
        "nama_petugas": petugas["nama_petugas"],
        "username": petugas["username"],
        "no_hp": petugas["no_hp"],
    }
    token = create_access_token(
        {"sub": str(petugas["id_petugas"]), "role": "petugas", "username": petugas["username"]}
    )
    return TokenResponse(access_token=token, role="petugas", user=user_info)


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    return current_user
