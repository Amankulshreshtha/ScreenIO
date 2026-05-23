import os
import re
import time
from google import genai
from google.genai import errors
from django.conf import settings

def normalize_score(score_str):
    """
    Normalizes score strings (decimals like 7.3, words like 'Seven', or ranges like '8/10')
    into a clean Float value capped between 1.0 and 10.0.
    """
    if not score_str:
        return 5.0
        
    s = score_str.strip().lower()
    
    # Remove common fractions/suffixes
    s = re.sub(r'/(?:10|ten)', '', s)
    s = re.sub(r'out of (?:10|ten)', '', s)
    s = s.strip()

    # Word/number mappings
    word_to_num = {
        'one': 1.0, 'two': 2.0, 'three': 3.0, 'four': 4.0, 'five': 5.0,
        'six': 6.0, 'seven': 7.0, 'eight': 8.0, 'nine': 9.0, 'ten': 10.0,
        '1': 1.0, '2': 2.0, '3': 3.0, '4': 4.0, '5': 5.0,
        '6': 6.0, '7': 7.0, '8': 8.0, '9': 9.0, '10': 10.0,
        '1.0': 1.0, '2.0': 2.0, '3.0': 3.0, '4.0': 4.0, '5.0': 5.0,
        '6.0': 6.0, '7.0': 7.0, '8.0': 8.0, '9.0': 9.0, '10.0': 10.0
    }
    
    if s in word_to_num:
        return word_to_num[s]
        
    # Regex parse float/int
    match = re.search(r'\d+(?:\.\d+)?', s)
    if match:
        try:
            val = float(match.group(0))
            return max(1.0, min(10.0, round(val, 1)))
        except ValueError:
            pass
            
    # Text-matching fallback inside phrase (e.g. "it is seven out of...")
    for word, num in word_to_num.items():
        if word in s:
            return num
            
    return 5.0

def parse_screening_output(full_text, resume_text=""):
    """
    Parses structural text into structured fields: NAME, SCORE, REASONS.
    """
    name = "Candidate"
    score = 5.0
    reasons = []

    # 1. Parse Name
    name_match = re.search(r'NAME:\s*(.+)', full_text, re.IGNORECASE)
    if name_match:
        name = name_match.group(1).strip()
    else:
        # Fallback: First non-empty line of the resume is usually candidate's name
        lines = [l.strip() for l in resume_text.split('\n') if l.strip()]
        if lines:
            name = lines[0][:100]

    # 2. Parse Score
    score_match = re.search(r'SCORE:\s*(.+)', full_text, re.IGNORECASE)
    if score_match:
        raw_score = score_match.group(1).strip()
        raw_score = raw_score.split('\n')[0].strip()
        score = normalize_score(raw_score)

    # 3. Parse Reasons
    reasons_block = re.search(r'REASONS:\s*(.*)', full_text, re.DOTALL | re.IGNORECASE)
    if reasons_block:
        raw_reasons = reasons_block.group(1).strip()
        bullets = re.findall(r'(?:^\s*[-*•\d\.]+\s*)(.+)', raw_reasons, re.MULTILINE)
        reasons = [b.strip() for b in bullets if b.strip()][:3]
        
    # Fallback splitting by lines if bullets parser missed
    if len(reasons) < 3:
        lines = [l.strip().lstrip('-*• ').strip() for l in full_text.split('\n') if l.strip()]
        reasons_idx = -1
        for idx, line in enumerate(lines):
            if "reasons" in line.lower():
                reasons_idx = idx
                break
        if reasons_idx != -1:
            reasons = [r for r in lines[reasons_idx + 1:reasons_idx + 4] if r]

    # Clean reasons and pad to exactly 3
    reasons = [r[:300] for r in reasons if r]
    while len(reasons) < 3:
        reasons.append("Review candidate qualifications in the resume details.")

    return name, score, reasons

def mock_gemini_stream(job_description, resume):
    """
    Streams a mock screening response for test environments where GEMINI_API_KEY is not set.
    """
    lines = [l.strip() for l in resume.split('\n') if l.strip()]
    candidate_name = lines[0][:50] if lines else "Alex Morgan"
    
    simulated_response = f"""NAME: {candidate_name}
SCORE: 8.5
REASONS:
- Strongly matches primary technical requirements and showcases relevant portfolio items.
- Clear evidence of leading teams and designing scalable architectural layouts.
- Secondary credentials/tools mentioned in the description were not explicitly listed.
"""
    for i in range(0, len(simulated_response), 10):
        chunk = simulated_response[i:i+10]
        yield chunk
        time.sleep(0.04)

def get_gemini_client():
    api_key = getattr(settings, "GEMINI_API_KEY", "") or os.getenv("GEMINI_API_KEY", "")
    if not api_key or api_key == "your_gemini_api_key_here":
        return None
    return genai.Client(api_key=api_key)

def generate_screening_stream(job_description, resume):
    """
    Streams the content from Gemini model, yielding raw text chunks.
    Falls back to mock_gemini_stream if the client is not configured.
    """
    client = get_gemini_client()
    if not client:
        # Stream mock if API key isn't provided (for zero-configuration local testing)
        yield from mock_gemini_stream(job_description, resume)
        return

    prompt = f"""You are an expert HR applicant screening assistant.
Analyze the following Candidate Resume against the Job Description.

Job Description:
{job_description}

Candidate Resume:
{resume}

Evaluate the match and provide:
1. The extracted/parsed candidate name.
2. An overall score from 1 to 10 (where 1 is poor and 10 is perfect match).
3. Exactly 3 concise, actionable bullet-point reasons justifying the score (highlighting key strengths, gaps, or experience match).

You MUST respond strictly in the following format:
NAME: <candidate_name>
SCORE: <score_number>
REASONS:
- <Reason 1>
- <Reason 2>
- <Reason 3>

Do not include any introductory or concluding text. Be objective and direct.
"""

    try:
        response = client.models.generate_content_stream(
            model='gemini-2.5-flash',
            contents=prompt
        )
        for chunk in response:
            if chunk.text:
                yield chunk.text
    except Exception as e:
        # Standard fallback if the external API request fails
        yield f"NAME: Candidate\nSCORE: 5.0\nREASONS:\n- Error in Gemini Stream: {str(e)}\n- Fallback score assigned due to API exception.\n- Please verify API key configuration."
