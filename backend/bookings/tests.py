from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from accounts.models import CustomUser
from workers.models import WorkerProfile
from bookings.models import Review, Notification


class BookingFlowAndEnforcementTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.customer = CustomUser.objects.create_user(
            email="cust@example.com",
            password="Password123!",
            role="CUSTOMER",
            first_name="Customer",
            last_name="One",
        )

        self.approved_worker_user = CustomUser.objects.create_user(
            email="approved@example.com",
            password="Password123!",
            role="WORKER",
            first_name="Approved",
            last_name="Worker",
        )
        self.approved_worker = WorkerProfile.objects.create(
            user=self.approved_worker_user,
            service_category="Plumbing",
            address="12 Main St",
            verification_status="APPROVED",
            is_available=True,
            latitude=12.9716,
            longitude=77.5946,
        )

        self.unapproved_worker_user = CustomUser.objects.create_user(
            email="pending@example.com",
            password="Password123!",
            role="WORKER",
            first_name="Pending",
            last_name="Worker",
        )
        self.unapproved_worker = WorkerProfile.objects.create(
            user=self.unapproved_worker_user,
            service_category="Plumbing",
            address="14 Main St",
            verification_status="PENDING",
            is_available=True, # artificially online
            latitude=12.9716,
            longitude=77.5946,
        )

    def test_customer_cannot_book_unapproved_worker(self):
        self.client.force_authenticate(user=self.customer)
        payload = {
            "worker_id": self.unapproved_worker.id,
            "service_category": "Plumbing",
            "description": "Pipe leaking",
            "service_address": "100 Rose Ave",
            "customer_latitude": 12.9710,
            "customer_longitude": 77.5940,
        }
        response = self.client.post("/api/bookings/create/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("not approved", response.data.get("error", "").lower())

    def test_complete_booking_lifecycle_and_review(self):
        # 1. Customer creates booking with approved worker
        self.client.force_authenticate(user=self.customer)
        payload = {
            "worker_id": self.approved_worker.id,
            "service_category": "Plumbing",
            "description": "Fix kitchen sink",
            "service_address": "100 Rose Ave",
            "customer_latitude": 12.9710,
            "customer_longitude": 77.5940,
        }
        create_resp = self.client.post("/api/bookings/create/", payload, format="json")
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        booking_id = create_resp.data["booking"]["id"]

        # Worker should have received a notification
        self.assertTrue(
            Notification.objects.filter(recipient=self.approved_worker_user, booking_id=booking_id).exists()
        )

        # 2. Worker accepts booking
        self.client.force_authenticate(user=self.approved_worker_user)
        accept_resp = self.client.post(f"/api/bookings/{booking_id}/respond/", {"action": "ACCEPT"}, format="json")
        self.assertEqual(accept_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(accept_resp.data["booking"]["status"], "ACCEPTED")

        # 3. Worker starts job
        start_resp = self.client.post(f"/api/bookings/{booking_id}/start/", format="json")
        self.assertEqual(start_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(start_resp.data["booking"]["status"], "IN_PROGRESS")

        # 4. Customer attempts to review in-progress job (should fail)
        self.client.force_authenticate(user=self.customer)
        premature_review = self.client.post(
            "/api/bookings/reviews/create/",
            {"booking": booking_id, "rating": 5, "comment": "Great"},
            format="json",
        )
        self.assertEqual(premature_review.status_code, status.HTTP_400_BAD_REQUEST)

        # 5. Worker completes job
        self.client.force_authenticate(user=self.approved_worker_user)
        complete_resp = self.client.post(f"/api/bookings/{booking_id}/complete/", format="json")
        self.assertEqual(complete_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(complete_resp.data["booking"]["status"], "COMPLETED")

        # 6. Customer reviews completed job
        self.client.force_authenticate(user=self.customer)
        review_resp = self.client.post(
            "/api/bookings/reviews/create/",
            {"booking": booking_id, "rating": 5, "comment": "Excellent plumbing work!"},
            format="json",
        )
        self.assertEqual(review_resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Review.objects.filter(booking_id=booking_id).exists())
