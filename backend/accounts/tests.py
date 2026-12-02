import os
from unittest.mock import patch

from django.core.management import call_command, CommandError
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from accounts.models import CustomUser
from workers.models import WorkerProfile


class BootstrapAdminCommandTests(TestCase):
    def test_creates_admin_and_does_not_reset_existing_admin_password(self):
        env = {
            "WORKMATE_ADMIN_EMAIL": "admin@gmail.com",
            "WORKMATE_ADMIN_PASSWORD": "A-strong-generated-passphrase-42",
        }

        with patch.dict(os.environ, env):
            call_command("bootstrap_admin")
            admin = CustomUser.objects.get(email="admin@gmail.com")
            self.assertTrue(admin.is_active)
            self.assertTrue(admin.is_staff)
            self.assertTrue(admin.is_superuser)
            self.assertEqual(admin.role, "ADMIN")
            self.assertTrue(admin.check_password(env["WORKMATE_ADMIN_PASSWORD"]))

            admin.set_password("A-different-password-for-testing-43")
            admin.save(update_fields=["password"])
            call_command("bootstrap_admin")

        admin.refresh_from_db()
        self.assertTrue(admin.check_password("A-different-password-for-testing-43"))

    def test_does_nothing_without_bootstrap_environment(self):
        with patch.dict(
            os.environ,
            {"WORKMATE_ADMIN_EMAIL": "", "WORKMATE_ADMIN_PASSWORD": ""},
        ):
            call_command("bootstrap_admin")

        self.assertFalse(CustomUser.objects.filter(email="admin@gmail.com").exists())

    def test_requires_both_bootstrap_values(self):
        with patch.dict(
            os.environ,
            {
                "WORKMATE_ADMIN_EMAIL": "admin@gmail.com",
                "WORKMATE_ADMIN_PASSWORD": "",
            },
        ):
            with self.assertRaises(CommandError):
                call_command("bootstrap_admin")


class AccountsApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_customer_registration(self):
        payload = {
            "first_name": "John",
            "last_name": "Doe",
            "email": "john@example.com",
            "phone": "9876543210",
            "role": "CUSTOMER",
            "password": "Password123!",
        }
        response = self.client.post("/api/auth/register/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(CustomUser.objects.filter(email="john@example.com").exists())
        user = CustomUser.objects.get(email="john@example.com")
        self.assertEqual(user.role, "CUSTOMER")

    def test_worker_registration_starts_as_pending_and_offline(self):
        payload = {
            "first_name": "Sam",
            "last_name": "Electrician",
            "email": "sam@example.com",
            "phone": "9876543211",
            "role": "WORKER",
            "password": "Password123!",
            "service": "Electrical",
            "location": "Downtown",
        }
        response = self.client.post("/api/auth/register/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = CustomUser.objects.get(email="sam@example.com")
        self.assertEqual(user.role, "WORKER")
        profile = WorkerProfile.objects.get(user=user)
        self.assertEqual(profile.verification_status, "PENDING")
        self.assertFalse(profile.is_available)
        self.assertEqual(profile.service_category, "Electrical")

    def test_login_returns_token_and_user_data(self):
        user = CustomUser.objects.create_user(
            email="testuser@example.com",
            password="Password123!",
            role="CUSTOMER",
            first_name="Test",
            last_name="User",
        )
        self.assertEqual(user.role, "CUSTOMER")
        response = self.client.post(
            "/api/auth/login/",
            {"email": "testuser@example.com", "password": "Password123!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("user", response.data)
        self.assertEqual(response.data["user"]["role"], "CUSTOMER")
