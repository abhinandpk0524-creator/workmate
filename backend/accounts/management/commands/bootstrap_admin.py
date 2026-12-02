import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction


class Command(BaseCommand):
    help = "Ensure the configured bootstrap admin account exists."

    def handle(self, *args, **options):
        email = os.getenv("WORKMATE_ADMIN_EMAIL", "").strip()
        password = os.getenv("WORKMATE_ADMIN_PASSWORD", "")

        if not email and not password:
            self.stdout.write("Admin bootstrap is not configured; skipping.")
            return

        if not email or not password:
            raise CommandError(
                "Both WORKMATE_ADMIN_EMAIL and WORKMATE_ADMIN_PASSWORD must be set."
            )

        if len(password) < 16:
            raise CommandError(
                "WORKMATE_ADMIN_PASSWORD must be at least 16 characters."
            )

        user_model = get_user_model()
        email = user_model.objects.normalize_email(email)

        with transaction.atomic():
            user = user_model.objects.filter(email__iexact=email).first()

            if (
                user
                and user.is_active
                and user.is_staff
                and user.is_superuser
                and user.role == "ADMIN"
            ):
                self.stdout.write("Admin account is already configured.")
                return

            if user is None:
                user_model.objects.create_superuser(email=email, password=password)
                action = "created"
            else:
                user.role = "ADMIN"
                user.is_active = True
                user.is_staff = True
                user.is_superuser = True
                user.set_password(password)
                user.save(
                    update_fields=[
                        "role",
                        "is_active",
                        "is_staff",
                        "is_superuser",
                        "password",
                    ]
                )
                action = "promoted"

        self.stdout.write(self.style.SUCCESS(f"Admin account {action}: {email}"))
