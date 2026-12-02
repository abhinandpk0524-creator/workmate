from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from accounts.models import CustomUser
from workers.models import WorkerProfile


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
