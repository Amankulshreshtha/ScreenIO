import json
from django.http import StreamingHttpResponse
from django.contrib.auth.models import User
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated

from .models import Application
from .serializers import ApplicationSerializer, UserSerializer
from .ai_utils import generate_screening_stream, parse_screening_output

class RegisterView(APIView):
    """
    Public registration view to allow creation of HR user accounts.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = UserSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class ApplicationListView(APIView):
    """
    Lists past screenings.
    
    [SECURITY FIX FOR TASK A-3]:
    Instead of pulling all records via `Application.objects.all()`, we filter specifically by the
    logged-in user (`request.user`) who ran the screenings. This resolves BOLA (Broken Object Level
    Authorization) and IDOR vulnerabilities, securing sensitive applicant records from other users.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Securely retrieve only applications created by the authenticated user
        apps = Application.objects.filter(created_by=request.user).order_by('-created_at')
        
        # Paginate results using PageNumberPagination to seamlessly support 500+ records
        paginator = self.paginator
        page = paginator.paginate_queryset(apps, request, view=self)
        if page is not None:
            serializer = ApplicationSerializer(page, many=True)
            return paginator.get_paginated_response(serializer.data)
            
        serializer = ApplicationSerializer(apps, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @property
    def paginator(self):
        if not hasattr(self, '_paginator'):
            from rest_framework.pagination import PageNumberPagination
            self._paginator = PageNumberPagination()
        return self._paginator

class ScreenCandidateView(APIView):
    """
    Streams AI screening analysis (Task C-1).
    
    [BUGS FIXED FOR TASK A-1]:
    1. Added permission_classes = [IsAuthenticated]:
       The starter code saved created_by=request.user without requiring authentication. Unauthenticated requests
       would crash with a ValueError because request.user would be an AnonymousUser instance.
    2. Input Validation (KeyError Fix):
       Instead of accessing request.data['key'] directly (which throws KeyError 500 if fields are missing),
       we validate the request parameters first and return 400 Bad Request if missing.
    3. Corrected OpenAI/AI Client and error-handling:
       Replaced deprecated v0 openai client call with official, up-to-date Google Gemini SDK call via the ai_utils helper,
       wrapped with exception catch-blocks.
    4. HTTP Status Code:
       Returns appropriate streaming and creation protocols rather than generic raw values.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        job_desc = request.data.get('job_description')
        resume = request.data.get('resume')

        # Check for missing parameters (Bug Fix #2: KeyError prevention)
        if not job_desc or not resume:
            return Response(
                {"error": "Both 'job_description' and 'resume' are required fields."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Store authenticated user context securely before entering streaming generator
        user = request.user

        def event_stream_generator():
            full_generated_text = ""
            
            # Stream chunks from Gemini in real-time (Task C-1)
            for chunk in generate_screening_stream(job_desc, resume):
                full_generated_text += chunk
                # Yield standard SSE chunk payload
                yield f"data: {json.dumps({'chunk': chunk})}\n\n"

            # Generation finished, perform post-processing and DB persistence on backend
            try:
                # Extract structured Candidate Name, normalized Score, and bullet point Reasons (Tasks B-3 / C-1)
                candidate_name, ai_score, ai_reasons = parse_screening_output(full_generated_text, resume)
                
                # Save screening to database
                app = Application.objects.create(
                    job_description=job_desc,
                    resume=resume,
                    ai_score=ai_score,
                    ai_reasons=ai_reasons,
                    candidate_name=candidate_name,
                    created_by=user
                )
                
                # Yield terminal JSON event with final database payload
                yield f"data: {json.dumps({'done': True, 'application': ApplicationSerializer(app).data})}\n\n"
            except Exception as e:
                # Catch any DB or parsing failures, yield error event
                yield f"data: {json.dumps({'error': f'Database save failed: {str(e)}'})}\n\n"

        # Return unbuffered streaming HTTP response utilizing Server-Sent Events protocol
        response = StreamingHttpResponse(
            event_stream_generator(), 
            content_type="text/event-stream"
        )
        # Disable buffering in proxies/nginx
        response['X-Accel-Buffering'] = 'no'
        response['Cache-Control'] = 'no-cache'
        return response
