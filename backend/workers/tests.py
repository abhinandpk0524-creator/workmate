from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from accounts.models import CustomUser
from workers.models import WorkerProfile


class WorkersEnforcementTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        # Customer
        self.customer = CustomUser.objects.create_user(
            email="cust@example.com",
            password="Password123!",
            role="CUSTOMER",
            first_name="Cust",
            last_name="Omer",
        )

        # Unapproved worker
        self.unapproved_user = CustomUser.objects.create_user(
            email="pending@example.com",
            password="Password123!",
            role="WORKER",
            first_name="Pending",
            last_name="Worker",
        )
        self.unapproved_profile = WorkerProfile.objects.create(
            user=self.unapproved_user,
            service_category="Electrical",
            address="123 Street",
            verification_status="PENDING",
            is_available=False,
            latitude=12.9716,
            longitude=77.5946,
        )

        # Approved worker
        self.approved_user = CustomUser.objects.create_user(
            email="approved@example.com",
            password="Password123!",
            role="WORKER",
            first_name="Approved",
            last_name="Worker",
        )
        self.approved_profile = WorkerProfile.objects.create(
            user=self.approved_user,
            service_category="Electrical",
            address="125 Street",
            verification_status="APPROVED",
            is_available=False,
            latitude=12.9716,
            longitude=77.5946,
        )

    def test_unapproved_worker_cannot_go_online(self):
        self.client.force_authenticate(user=self.unapproved_user)
        response = self.client.post("/api/workers/availability/", {"is_available": True}, format="json")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.unapproved_profile.refresh_from_db()
        self.assertFalse(self.unapproved_profile.is_available)

    def test_unapproved_worker_cannot_update_location(self):
        self.client.force_authenticate(user=self.unapproved_user)
        response = self.client.post("/api/workers/location/", {"latitude": 12.97, "longitude": 77.59}, format="json")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_unapproved_worker_never_appears_in_customer_search(self):
        # Force set unapproved worker to is_available=True directly in DB to test query safety
        WorkerProfile.objects.filter(id=self.unapproved_profile.id).update(is_available=True)

        self.client.force_authenticate(user=self.customer)
        response = self.client.get(
            "/api/workers/nearby/",
            {"latitude": 12.9716, "longitude": 77.5946, "radius": 10, "service": "Electrical"}
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        worker_ids = [w["worker_id"] for w in response.data["workers"]]
        self.assertNotIn(self.unapproved_profile.id, worker_ids)

    def test_approved_online_worker_appears_in_customer_search(self):
        # Approved worker sets availability
        self.client.force_authenticate(user=self.approved_user)
        avail_resp = self.client.post("/api/workers/availability/", {"is_available": True}, format="json")
        self.assertEqual(avail_resp.status_code, status.HTTP_200_OK)

        self.client.force_authenticate(user=self.customer)
        response = self.client.get(
            "/api/workers/nearby/",
            {"latitude": 12.9716, "longitude": 77.5946, "radius": 10, "service": "Electrical"}
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        worker_ids = [w["worker_id"] for w in response.data["workers"]]
        self.assertIn(self.approved_profile.id, worker_ids)
