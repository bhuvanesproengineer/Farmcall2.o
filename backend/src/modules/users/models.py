from sqlalchemy import Column, String, Integer
from src.utils.db import Base

class UserModel(Base):
    __tablename__ = "users_table"

    id = Column(Integer, primary_key=True)
    name = Column(String(50))
    username = Column(String(50), nullable=False)
    hashed_password = Column(String(100), nullable=False)
    email = Column(String(50))