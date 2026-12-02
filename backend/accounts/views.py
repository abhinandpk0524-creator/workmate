
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import (
    RegisterSerializer,
    CustomTokenObtainPairSerializer
)
from .profile_serializers import (
    CustomerProfileSerializer,
    WorkerProfileSerializer,
)
from workers.models import WorkerProfile


@api_view(['POST'])
@permission_classes([AllowAny])
def register_api(request):

    serializer = RegisterSerializer(data=request.data)

    if serializer.is_valid():

        user = serializer.save()

        return Response(
            {
                "message": "Registration successful",
                "user": {
                    "id": user.id,
                    "first_name": user.first_name,
                    "last_name": user.last_name,
                    "email": user.email,
                    "phone": user.phone,
                    "role": user.role,
                }
            },
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


class CustomLoginView(TokenObtainPairView):

    serializer_class = CustomTokenObtainPairSerializer


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def profile_api(request):

    user = request.user
    role = 'ADMIN' if (user.is_staff or user.is_superuser or str(user.role).upper() == 'ADMIN') else str(user.role).upper()

    data = {
        "id": user.id,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "phone": user.phone,
        "role": role,
        "is_staff": user.is_staff,
        "is_superuser": user.is_superuser,
    }

    if role == 'WORKER':
        verification_status = "PENDING"
        if hasattr(user, 'worker_profile'):
            verification_status = user.worker_profile.verification_status
        data['verification_status'] = verification_status

    return Response(data)


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def customer_profile(request):

    if (
        request.user.role != "CUSTOMER"
        and not request.user.is_staff
        and not request.user.is_superuser
        and str(request.user.role).upper() != "ADMIN"
    ):
        return Response(
            {"error": "Customer access only."},
            status=status.HTTP_403_FORBIDDEN
        )

    if request.method == "GET":
        serializer = CustomerProfileSerializer(request.user)
        return Response(serializer.data)

    serializer = CustomerProfileSerializer(
        request.user,
        data=request.data,
        partial=True
    )

    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def worker_profile(request):

    if request.user.role != "WORKER":
        return Response(
            {"error": "Worker access only."},
            status=status.HTTP_403_FORBIDDEN
        )

    try:
        profile = WorkerProfile.objects.get(user=request.user)
    except WorkerProfile.DoesNotExist:
        return Response(
            {"error": "Worker profile not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    if request.method == "GET":
        serializer = WorkerProfileSerializer(profile)
        return Response(serializer.data)

    serializer = WorkerProfileSerializer(
        profile,
        data=request.data,
        partial=True
    )

    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )