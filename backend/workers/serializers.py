from rest_framework import serializers
from django.db import models
from .models import WorkerProfile


class WorkerProfileSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(
        source="user.first_name",
        read_only=True
    )

    last_name = serializers.CharField(
        source="user.last_name",
        read_only=True
    )

    email = serializers.EmailField(
        source="user.email",
        read_only=True
    )

    phone = serializers.CharField(
        source="user.phone",
        read_only=True
    )

    name = serializers.SerializerMethodField()
    rating = serializers.SerializerMethodField()
    rating_count = serializers.SerializerMethodField()

    class Meta:
        model = WorkerProfile
        fields = [
            "id",
            "user",
            "first_name",
            "last_name",
            "name",
            "email",
            "phone",
            "service_category",
            "experience_years",
            "hourly_rate",
            "service_area",
            "description",
            "verification_status",
            "is_available",
            "latitude",
            "longitude",
            "address",
            "rating",
            "rating_count",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "user",
            "verification_status",
            "is_available",
            "latitude",
            "longitude",
            "rating",
            "rating_count",
            "created_at",
            "updated_at",
        ]

    def get_name(self, obj):
        return (
            obj.user.get_full_name()
            or obj.user.email
        )

    def get_rating(self, obj):
        if hasattr(obj, 'received_reviews'):
            avg = obj.received_reviews.aggregate(avg=models.Avg('rating'))['avg']
            return round(float(avg), 1) if avg is not None else None
        return None

    def get_rating_count(self, obj):
        if hasattr(obj, 'received_reviews'):
            return obj.received_reviews.count()
        return 0