
from django.db import models
from django.conf import settings


class WorkerProfile(models.Model):

    VERIFICATION_CHOICES = (
        ('PENDING', 'Pending'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
    )

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='worker_profile'
    )

    service_category = models.CharField(
        max_length=255,
        blank=True
    )

    experience_years = models.PositiveSmallIntegerField(
        default=0
    )

    hourly_rate = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=299.00
    )

    service_area = models.CharField(
        max_length=200,
        blank=True
    )

    description = models.TextField(blank=True)

    verification_status = models.CharField(
        max_length=10,
        choices=VERIFICATION_CHOICES,
        default='PENDING'
    )

    is_available = models.BooleanField(default=False)

    # Current GPS location
    latitude = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True
    )

    longitude = models.DecimalField(
        max_digits=10,
        decimal_places=7,
        null=True,
        blank=True
    )

    address = models.CharField(
        max_length=255,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user.email} - {self.verification_status}"
