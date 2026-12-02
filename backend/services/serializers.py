from rest_framework import serializers
from .models import ServiceCategory


class ServiceCategorySerializer(serializers.ModelSerializer):

    class Meta:
        model = ServiceCategory
        fields = [
            "id",
            "name",
            "description",
            "icon",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]