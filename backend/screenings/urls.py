from django.urls import path
from .views import ApplicationListView, ScreenCandidateView

urlpatterns = [
    path('', ApplicationListView.as_view(), name='application-list'),
    path('screen/', ScreenCandidateView.as_view(), name='screen-candidate'),
]
