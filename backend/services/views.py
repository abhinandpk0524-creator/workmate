from rest_framework.decorators import (
    api_view,
    permission_classes,
)
from rest_framework.permissions import AllowAny
from accounts.permissions import IsAdminUserOrStaff
from rest_framework.response import Response
from rest_framework import status

from .models import ServiceCategory
from .serializers import ServiceCategorySerializer


@api_view(["GET"])
@permission_classes([AllowAny])
def service_list(request):

    services = ServiceCategory.objects.filter(
        is_active=True
    )

    serializer = ServiceCategorySerializer(
        services,
        many=True
    )

    return Response(serializer.data)


@api_view(["GET"])
@permission_classes([IsAdminUserOrStaff])
def all_services_admin(request):

    services = ServiceCategory.objects.all().order_by("name")
    serializer = ServiceCategorySerializer(
        services,
        many=True
    )

    return Response(serializer.data)


@api_view(["POST"])
@permission_classes([IsAdminUserOrStaff])
def add_service(request):

    serializer = ServiceCategorySerializer(
        data=request.data
    )

    if serializer.is_valid():
        serializer.save()
        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


@api_view(["PUT", "PATCH"])
@permission_classes([IsAdminUserOrStaff])
def update_service(request, service_id):

    try:
        service = ServiceCategory.objects.get(
            id=service_id
        )
    except ServiceCategory.DoesNotExist:
        return Response(
            {"error": "Service not found"},
            status=status.HTTP_404_NOT_FOUND
        )

    serializer = ServiceCategorySerializer(
        service,
        data=request.data,
        partial=request.method == "PATCH"
    )

    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


@api_view(["DELETE"])
@permission_classes([IsAdminUserOrStaff])
def delete_service(request, service_id):

    try:
        service = ServiceCategory.objects.get(
            id=service_id
        )
    except ServiceCategory.DoesNotExist:
        return Response(
            {"error": "Service not found"},
            status=status.HTTP_404_NOT_FOUND
        )

    service.delete()

    return Response(
        {"message": "Service deleted successfully"},
        status=status.HTTP_200_OK
    )