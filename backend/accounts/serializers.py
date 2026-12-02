
import re
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import CustomUser
from workers.models import WorkerProfile

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    service = serializers.CharField(
        write_only=True, required=False, allow_blank=True
    )
    location = serializers.CharField(
        write_only=True, required=False, allow_blank=True
    )

    class Meta:
        model = CustomUser
        fields = [
            "id",
            "first_name",
            "last_name",
            "email",
            "phone",
            "role",
            "password",
            "service",
            "location",
        ]

    def validate_email(self, value):
        email = value.strip().lower()
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            raise serializers.ValidationError("Enter a valid email address.")
        if CustomUser.objects.filter(email=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_phone(self, value):
        val = str(value).strip()
        if not re.match(r"^\d{10}$", val):
            raise serializers.ValidationError("Enter a valid 10-digit phone number.")
        return val

    def validate_role(self, value):
        if value not in ["CUSTOMER", "WORKER"]:
            raise serializers.ValidationError(
                "Select CUSTOMER or WORKER."
            )
        return value

    def validate(self, attrs):
        if attrs.get("role") == "WORKER":
            if not attrs.get("service", "").strip():
                raise serializers.ValidationError({
                    "service": "Please select a service category."
                })

            if not attrs.get("location", "").strip():
                raise serializers.ValidationError({
                    "location": "Please enter your work location."
                })

        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password")
        service = validated_data.pop("service", "")
        location = validated_data.pop("location", "")

        user = CustomUser.objects.create_user(
            password=password,
            **validated_data
        )

        if user.role == "WORKER":
            WorkerProfile.objects.create(
                user=user,
                service_category=service,
                address=location,
                verification_status="PENDING",
                is_available=False,
            )

        return user

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        role = 'ADMIN' if (user.is_staff or user.is_superuser or str(user.role).upper() == 'ADMIN') else str(user.role).upper()
        token['email'] = user.email
        token['role'] = role
        token['is_staff'] = user.is_staff
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        role = 'ADMIN' if (self.user.is_staff or self.user.is_superuser or str(self.user.role).upper() == 'ADMIN') else str(self.user.role).upper()

        user_data = {
            'id': self.user.id,
            'first_name': self.user.first_name,
            'last_name': self.user.last_name,
            'email': self.user.email,
            'phone': self.user.phone,
            'role': role,
            'is_staff': self.user.is_staff,
            'is_superuser': self.user.is_superuser,
        }

        if role == 'WORKER':
            verification_status = "PENDING"
            if hasattr(self.user, 'worker_profile'):
                verification_status = self.user.worker_profile.verification_status
            user_data['verification_status'] = verification_status

        data['user'] = user_data

        return data
