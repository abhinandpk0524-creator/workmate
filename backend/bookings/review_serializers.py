from rest_framework import serializers
from .models import Review


class ReviewSerializer(serializers.ModelSerializer):

    customer_name = serializers.SerializerMethodField()
    worker_name = serializers.SerializerMethodField()
    service_category = serializers.CharField(
        source="booking.service_category",
        read_only=True
    )

    class Meta:
        model = Review
        fields = [
            "id",
            "booking",
            "customer",
            "customer_name",
            "worker",
            "worker_name",
            "service_category",
            "rating",
            "comment",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "booking",
            "customer",
            "customer_name",
            "worker",
            "worker_name",
            "service_category",
            "created_at",
        ]

    def get_customer_name(self, obj):
        return (
            obj.customer.get_full_name()
            or obj.customer.email
        )

    def get_worker_name(self, obj):
        return (
            obj.worker.user.get_full_name()
            or obj.worker.user.email
        )

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError(
                "Rating must be between 1 and 5."
            )
        return value