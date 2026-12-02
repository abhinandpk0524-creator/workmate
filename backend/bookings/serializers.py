
from rest_framework import serializers
from .models import Booking, Complaint


class BookingSerializer(serializers.ModelSerializer):
    customer_name = serializers.SerializerMethodField()
    customer_phone = serializers.CharField(
        source="customer.phone", read_only=True
    )
    worker_name = serializers.SerializerMethodField()
    worker_email = serializers.EmailField(
        source="worker.user.email", read_only=True
    )
    worker_phone = serializers.CharField(
        source="worker.user.phone", read_only=True
    )
    worker_latitude = serializers.SerializerMethodField()
    worker_longitude = serializers.SerializerMethodField()
    distance_km = serializers.SerializerMethodField()
    hourly_rate = serializers.SerializerMethodField()
    review = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = [
            "id",
            "customer",
            "customer_name",
            "customer_phone",
            "worker",
            "worker_name",
            "worker_email",
            "worker_phone",
            "worker_latitude",
            "worker_longitude",
            "service_category",
            "description",
            "service_address",
            "customer_latitude",
            "customer_longitude",
            "status",
            "payment_method",
            "payment_status",
            "amount",
            "transaction_id",
            "paid_at",
            "hourly_rate",
            "distance_km",
            "review",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "customer",
            "status",
            "review",
            "created_at",
            "updated_at",
        ]

    def get_worker_latitude(self, obj):
        return float(obj.worker.latitude) if obj.worker.latitude is not None else None

    def get_worker_longitude(self, obj):
        return float(obj.worker.longitude) if obj.worker.longitude is not None else None

    def get_distance_km(self, obj):
        if (
            obj.customer_latitude is not None
            and obj.customer_longitude is not None
            and getattr(obj, 'worker', None)
            and obj.worker.latitude is not None
            and obj.worker.longitude is not None
        ):
            try:
                import math
                r = 6371.0
                dlat = math.radians(float(obj.customer_latitude) - float(obj.worker.latitude))
                dlon = math.radians(float(obj.customer_longitude) - float(obj.worker.longitude))
                a = (
                    math.sin(dlat / 2) ** 2
                    + math.cos(math.radians(float(obj.worker.latitude)))
                    * math.cos(math.radians(float(obj.customer_latitude)))
                    * math.sin(dlon / 2) ** 2
                )
                c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
                return round(r * c, 1)
            except Exception:
                return None
        return None

    def get_hourly_rate(self, obj):
        return float(obj.worker.hourly_rate) if hasattr(obj.worker, 'hourly_rate') and obj.worker.hourly_rate else 299.0

    def get_review(self, obj):
        if hasattr(obj, 'review'):
            return {
                "id": obj.review.id,
                "rating": obj.review.rating,
                "comment": obj.review.comment,
            }
        return None

    def get_customer_name(self, obj):
        return obj.customer.get_full_name() or obj.customer.email

    def get_worker_name(self, obj):
        return (
            obj.worker.user.get_full_name()
            or obj.worker.user.email
        )


class ComplaintSerializer(serializers.ModelSerializer):
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.CharField(source="customer.email", read_only=True)
    worker_name = serializers.SerializerMethodField()
    worker_email = serializers.CharField(source="worker.user.email", read_only=True)
    service_category = serializers.CharField(source="booking.service_category", read_only=True)

    class Meta:
        model = Complaint
        fields = [
            "id",
            "booking",
            "customer",
            "customer_name",
            "customer_email",
            "worker",
            "worker_name",
            "worker_email",
            "service_category",
            "subject",
            "description",
            "status",
            "admin_notes",
            "created_at",
            "resolved_at",
        ]
        read_only_fields = [
            "id",
            "customer",
            "customer_name",
            "customer_email",
            "worker",
            "worker_name",
            "worker_email",
            "service_category",
            "created_at",
            "resolved_at",
        ]

    def get_customer_name(self, obj):
        return obj.customer.get_full_name() or obj.customer.email

    def get_worker_name(self, obj):
        return obj.worker.user.get_full_name() or obj.worker.user.email
