from rest_framework import serializers
from .models import CustomUser
from workers.models import WorkerProfile


class CustomerProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomUser
        fields = [
            "id",
            "first_name",
            "last_name",
            "email",
            "phone",
        ]
        read_only_fields = ["id", "email"]


class WorkerProfileSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(
        source="user.first_name",
        required=False
    )
    last_name = serializers.CharField(
        source="user.last_name",
        required=False
    )
    email = serializers.EmailField(
        source="user.email",
        read_only=True
    )
    phone = serializers.CharField(
        source="user.phone",
        required=False
    )

    class Meta:
        model = WorkerProfile
        fields = [
            "id",
            "first_name",
            "last_name",
            "email",
            "phone",
            "service_category",
            "experience_years",
            "hourly_rate",
            "service_area",
            "description",
            "address",
            "latitude",
            "longitude",
            "verification_status",
            "is_available",
        ]

        read_only_fields = [
            "id",
            "email",
            "latitude",
            "longitude",
            "verification_status",
            "is_available",
        ]

    def update(self, instance, validated_data):
        user_data = validated_data.pop("user", {})

        for field, value in user_data.items():
            setattr(instance.user, field, value)

        if user_data:
            instance.user.save()

        return super().update(instance, validated_data)