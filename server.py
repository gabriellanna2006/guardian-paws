from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt

ROOT_DIR = Path(_file_).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440  # 24 hours

security = HTTPBearer()

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Models
class UserRegister(BaseModel):
    name: str
    email: EmailStr
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: EmailStr
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ReportCreate(BaseModel):
    animal_type: str
    location: str
    description: str
    severity: str  # baixa, media, alta
    is_anonymous: bool = False
    reporter_name: Optional[str] = None
    reporter_contact: Optional[str] = None

class Report(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    animal_type: str
    location: str
    description: str
    severity: str
    is_anonymous: bool
    reporter_name: Optional[str] = None
    reporter_contact: Optional[str] = None
    user_id: Optional[str] = None
    status: str = "pendente"  # pendente, em_analise, resolvido
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ReportUpdate(BaseModel):
    status: str

# Helper Functions
def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_token(token: str):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    payload = verify_token(token)
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Credenciais inválidas")
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Usuário não encontrado")
    return User(**user)

# Routes
@api_router.post("/auth/register")
async def register(user_data: UserRegister):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    
    # Hash password
    hashed_password = bcrypt.hashpw(user_data.password.encode('utf-8'), bcrypt.gensalt())
    
    # Create user
    user = User(name=user_data.name, email=user_data.email)
    user_dict = user.model_dump()
    user_dict['password'] = hashed_password.decode('utf-8')
    user_dict['created_at'] = user_dict['created_at'].isoformat()
    
    await db.users.insert_one(user_dict)
    
    # Create token
    token = create_access_token({"sub": user.id})
    
    return {
        "token": token,
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email
        }
    }

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    # Find user
    user_data = await db.users.find_one({"email": credentials.email})
    if not user_data:
        raise HTTPException(status_code=401, detail="Email ou senha incorretos")
    
    # Verify password
    if not bcrypt.checkpw(credentials.password.encode('utf-8'), user_data['password'].encode('utf-8')):
        raise HTTPException(status_code=401, detail="Email ou senha incorretos")
    
    # Create token
    token = create_access_token({"sub": user_data['id']})
    
    return {
        "token": token,
        "user": {
            "id": user_data['id'],
            "name": user_data['name'],
            "email": user_data['email']
        }
    }

@api_router.get("/auth/me")
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

@api_router.post("/reports", response_model=Report)
async def create_report(report_data: ReportCreate, current_user: Optional[User] = None):
    # Create report
    report_dict = report_data.model_dump()
    report = Report(**report_dict)
    
    # If user is logged in and not anonymous, attach user_id
    if current_user and not report_data.is_anonymous:
        report.user_id = current_user.id
    
    doc = report.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.reports.insert_one(doc)
    return report

@api_router.post("/reports/anonymous", response_model=Report)
async def create_anonymous_report(report_data: ReportCreate):
    # Force anonymous
    report_dict = report_data.model_dump()
    report_dict['is_anonymous'] = True
    report = Report(**report_dict)
    
    doc = report.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.reports.insert_one(doc)
    return report

@api_router.get("/reports", response_model=List[Report])
async def get_reports(current_user: User = Depends(get_current_user)):
    reports = await db.reports.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    for report in reports:
        if isinstance(report['created_at'], str):
            report['created_at'] = datetime.fromisoformat(report['created_at'])
    
    return reports

@api_router.get("/reports/my", response_model=List[Report])
async def get_my_reports(current_user: User = Depends(get_current_user)):
    reports = await db.reports.find({"user_id": current_user.id}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    for report in reports:
        if isinstance(report['created_at'], str):
            report['created_at'] = datetime.fromisoformat(report['created_at'])
    
    return reports

@api_router.patch("/reports/{report_id}")
async def update_report(report_id: str, update_data: ReportUpdate, current_user: User = Depends(get_current_user)):
    result = await db.reports.update_one(
        {"id": report_id},
        {"$set": {"status": update_data.status}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Denúncia não encontrada")
    
    updated_report = await db.reports.find_one({"id": report_id}, {"_id": 0})
    if isinstance(updated_report['created_at'], str):
        updated_report['created_at'] = datetime.fromisoformat(updated_report['created_at'])
    
    return Report(**updated_report)

@api_router.get("/stats")
async def get_stats(current_user: User = Depends(get_current_user)):
    total_reports = await db.reports.count_documents({})
    pending_reports = await db.reports.count_documents({"status": "pendente"})
    resolved_reports = await db.reports.count_documents({"status": "resolvido"})
    
    return {
        "total": total_reports,
        "pendente": pending_reports,
        "resolvido": resolved_reports
    }

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(_name_)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()