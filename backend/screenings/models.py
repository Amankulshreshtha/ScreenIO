from django.db import models
from django.contrib.auth.models import User

class Application(models.Model):
    # The job description text candidate is screened against
    job_description = models.TextField()
    
    # The candidate's resume/CV text
    resume          = models.TextField()
    
    # Rounded float representation of Gemini's rating out of 10.0 (allows index-based filtering & sorting)
    ai_score        = models.FloatField(null=True, blank=True)
    
    # A JSON list storing exactly 3 concise bullet-point reasons justifying the rating
    ai_reasons      = models.JSONField(default=list, blank=True)
    
    # The name of the applicant, parsed from the resume by Gemini or provided by the user
    candidate_name  = models.CharField(max_length=255, blank=True)
    
    # Standard security field to associate each application with the user who ran the screening
    created_by      = models.ForeignKey(User, on_delete=models.CASCADE, related_name="applications")
    
    # Audit timestamp
    created_at      = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.candidate_name or 'Candidate'} - {self.ai_score or 'Unscored'} ({self.created_at.strftime('%Y-%m-%d')})"
