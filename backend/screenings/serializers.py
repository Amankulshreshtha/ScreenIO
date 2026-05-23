from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Application

class UserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, style={'input_type': 'password'})

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'password', 'first_name', 'last_name']

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', '')
        )
        return user

class ApplicationSerializer(serializers.ModelSerializer):
    created_by = serializers.PrimaryKeyRelatedField(read_only=True)
    created_by_username = serializers.CharField(source='created_by.username', read_only=True)

    class Meta:
        model = Application
        fields = [
            'id', 
            'job_description', 
            'resume', 
            'ai_score', 
            'ai_reasons', 
            'candidate_name', 
            'created_by', 
            'created_by_username',
            'created_at'
        ]
        read_only_fields = ['id', 'ai_score', 'ai_reasons', 'candidate_name', 'created_by', 'created_at']
