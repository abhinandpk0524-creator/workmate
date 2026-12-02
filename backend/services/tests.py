from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from services.models import ServiceCategory


class ServiceCategoryTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        ServiceCategory.objects.create(name="Plumbing", is_active=True)
        ServiceCategory.objects.create(name="Inactive Service", is_active=False)

    def test_public_service_list_returns_only_active(self):
        response = self.client.get("/api/services/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        names = [s["name"] for s in response.data]
        self.assertIn("Plumbing", names)
        self.assertNotIn("Inactive Service", names)
