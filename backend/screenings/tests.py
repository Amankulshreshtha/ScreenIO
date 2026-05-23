from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Application
from .ai_utils import normalize_score

class TestScoreNormalization(TestCase):
    """
    TASK B-3 / A-1: Verify that our score normalizer successfully converts
    decimal, word, fraction, or textual scores into floats out of 10.
    """
    def test_decimal_scores(self):
        self.assertEqual(normalize_score("7.3"), 7.3)
        self.assertEqual(normalize_score("8.7"), 8.7)
        self.assertEqual(normalize_score("11.5"), 10.0) # clamped

    def test_word_scores(self):
        self.assertEqual(normalize_score("Seven"), 7.0)
        self.assertEqual(normalize_score("eight"), 8.0)
        self.assertEqual(normalize_score("Ten"), 10.0)
        self.assertEqual(normalize_score("one"), 1.0)

    def test_fraction_scores(self):
        self.assertEqual(normalize_score("9/10"), 9.0)
        self.assertEqual(normalize_score("8 out of 10"), 8.0)
        self.assertEqual(normalize_score("5 out of ten"), 5.0)

    def test_fallback_invalid_scores(self):
        self.assertEqual(normalize_score("completely invalid text"), 5.0)
        self.assertEqual(normalize_score(""), 5.0)
        self.assertEqual(normalize_score(None), 5.0)

class TestAuthentication(APITestCase):
    """
    TASK A-1 / A-3: Verify that requests to secure endpoints are blocked
    unless authorized via JWT headers.
    """
    def setUp(self):
        self.user = User.objects.create_user(username="hr_user", password="password123")
        self.list_url = "/api/screenings/"
        self.screen_url = "/api/screenings/screen/"

    def test_unauthorized_list_fails(self):
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_unauthorized_screen_fails(self):
        response = self.client.post(self.screen_url, {"job_description": "test", "resume": "test"})
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_authorized_list_succeeds(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

class TestIDORSafeApplicationList(APITestCase):
    """
    TASK A-3: Verify that the BOLA/IDOR security vulnerability is fully resolved.
    Ensure User A cannot retrieve or view applications created by User B.
    """
    def setUp(self):
        self.user_a = User.objects.create_user(username="user_a", password="password123")
        self.user_b = User.objects.create_user(username="user_b", password="password123")
        
        # Create application for User A
        self.app_a = Application.objects.create(
            job_description="React Developer",
            resume="John Resume",
            ai_score=8.0,
            ai_reasons=["Reason A"],
            candidate_name="John Doe",
            created_by=self.user_a
        )
        
        # Create application for User B
        self.app_b = Application.objects.create(
            job_description="Python Engineer",
            resume="Sarah Resume",
            ai_score=9.0,
            ai_reasons=["Reason B"],
            candidate_name="Sarah Smith",
            created_by=self.user_b
        )
        self.list_url = "/api/screenings/"

    def test_user_a_only_sees_own_screenings(self):
        self.client.force_authenticate(user=self.user_a)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        data = response.data
        # If paginated, data will have 'results'
        results = data.get('results', data)
        
        # User A should see exactly 1 application
        self.assertEqual(len(results), 1)
        # It must be User A's screening
        self.assertEqual(results[0]['id'], self.app_a.id)
        self.assertEqual(results[0]['candidate_name'], "John Doe")

    def test_user_b_only_sees_own_screenings(self):
        self.client.force_authenticate(user=self.user_b)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        data = response.data
        results = data.get('results', data)
        
        # User B should see exactly 1 application
        self.assertEqual(len(results), 1)
        # It must be User B's screening
        self.assertEqual(results[0]['id'], self.app_b.id)
        self.assertEqual(results[0]['candidate_name'], "Sarah Smith")
