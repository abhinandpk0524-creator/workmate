from rest_framework.permissions import BasePermission


class IsAdminUserOrStaff(BasePermission):
    """
    Allows access to users who are marked as staff/superuser,
    or have the role 'ADMIN'.
    """
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (
                request.user.is_staff
                or request.user.is_superuser
                or str(getattr(request.user, "role", "")).upper() == "ADMIN"
            )
        )

