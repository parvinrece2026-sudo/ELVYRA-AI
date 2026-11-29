from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import requests
import asyncio
import edge_tts
import tempfile
import os
import re
from collections import Counter

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 1 * 1024 * 1024
CORS(app)

# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

OLLAMA_BASE_URL = os.environ.get(
    "OLLAMA_BASE_URL",
    "http://localhost:11434"
).rstrip("/")

OLLAMA_URL = f"{OLLAMA_BASE_URL}/api/chat"
OLLAMA_TAGS_URL = f"{OLLAMA_BASE_URL}/api/tags"

MODEL = "hf.co/dassomnath/Dhir-2B-GGUF:Q4_K_M"
OLLAMA_TIMEOUT = 180

VOICES = {
    "English": "en-US-AriaNeural",
    "Tamil": "ta-IN-PallaviNeural",
    "Malayalam": "ml-IN-SobhanaNeural",
    "Hindi": "hi-IN-SwaraNeural"
}

LANGUAGE_ALIASES = {
    "en": "English",
    "english": "English",
    "ta": "Tamil",
    "tamil": "Tamil",
    "ml": "Malayalam",
    "malayalam": "Malayalam",
    "hi": "Hindi",
    "hindi": "Hindi"
}
LANGUAGE_SCRIPT = {
    "Tamil": r"[\u0B80-\u0BFF]",
    "Malayalam": r"[\u0D00-\u0D7F]",
    "Hindi": r"[\u0900-\u097F]"
}


def normalize_language(language):
    if not isinstance(language, str):
        return "English"

    return LANGUAGE_ALIASES.get(
        language.strip().lower(),
        "English"
    )


# --------------------------------------------------
# LANGUAGE DETECTION
# --------------------------------------------------

def detect_language(text, selected="English"):

    if not isinstance(text, str):
        return normalize_language(selected)

    if re.search(r"[\u0B80-\u0BFF]", text):
        return "Tamil"

    if re.search(r"[\u0D00-\u0D7F]", text):
        return "Malayalam"

    if re.search(r"[\u0900-\u097F]", text):
        return "Hindi"

    return normalize_language(selected)


# --------------------------------------------------
# EMERGENCY DETECTION
# --------------------------------------------------

EMERGENCY_KEYWORDS = {
    "English": [
        "severe chest pain",
        "chest pain",
        "difficulty breathing",
        "cannot breathe",
        "can't breathe",
        "trouble breathing",
        "unconscious",
        "not responding",
        "sudden weakness",
        "one sided weakness",
        "face drooping",
        "slurred speech",
        "sudden vision loss",
        "severe bleeding",
        "bleeding heavily",
        "severe allergic reaction",
        "throat closing",
        "serious seizure",
        "multiple seizures",
        "poisoning",
        "overdose"
    ],

    "Tamil": [
        "மார்பு வலி",
        "நெஞ்சு வலி",
        "மூச்சு விட முடியவில்லை",
        "மூச்சுத்திணறல்",
        "சுவாசிக்க முடியவில்லை",
        "நினைவிழந்த",
        "நினைவிழப்பு",
        "மயங்கி விழுந்து",
        "திடீர் பலவீனம்",
        "ஒரு பக்கம் பலவீனம்",
        "கடுமையான இரத்தப்போக்கு",
        "அதிக இரத்தப்போக்கு",
        "விஷம் குடித்த",
        "அதிக மருந்து எடுத்த"
    ],

    "Hindi": [
        "सीने में तेज दर्द",
        "सीने में दर्द",
        "सांस लेने में परेशानी",
        "सांस नहीं आ रही",
        "सांस लेने में कठिनाई",
        "बेहोश",
        "होश नहीं आ रहा",
        "अचानक कमजोरी",
        "शरीर के एक तरफ कमजोरी",
        "बोलने में परेशानी",
        "अचानक दिखाई नहीं देना",
        "बहुत ज्यादा खून बहना",
        "गंभीर एलर्जी",
        "जहर खा लिया",
        "दवा की अधिक मात्रा"
    ],

    "Malayalam": [
        "നെഞ്ചുവേദന",
        "നെഞ്ചിൽ വേദന",
        "ശ്വാസം എടുക്കാൻ കഴിയുന്നില്ല",
        "ശ്വാസതടസ്സം",
        "ശ്വസിക്കാൻ കഴിയുന്നില്ല",
        "ബോധരഹിത",
        "ബോധം നഷ്ടപ്പെട്ടു",
        "പെട്ടെന്നുള്ള ബലക്കുറവ്",
        "സംസാരിക്കാൻ കഴിയുന്നില്ല",
        "കാഴ്ച നഷ്ടപ്പെട്ടു",
        "അമിത രക്തസ്രാവം",
        "കടുത്ത അലർജി",
        "വിഷം കഴിച്ചു",
        "മരുന്ന് അമിതമായി കഴിച്ചു"
    ]
}


EMERGENCY_MESSAGES = {
    "English": """
## Emergency medical help may be needed

Your message may describe a serious medical emergency.

- Contact emergency services immediately. In India, call **112**.
- Ask someone nearby to help you.
- Do not wait for an AI response.
- Do not drive yourself if you are seriously unwell.
- If you are under 18, immediately inform a parent, guardian or trusted adult.

ELVYRA AI cannot assess or treat emergencies.
""",

    "Tamil": """
## அவசர மருத்துவ உதவி தேவைப்படலாம்

உங்கள் செய்தி தீவிரமான மருத்துவ அவசரநிலையைக் குறிக்கலாம்.

- உடனடியாக அவசர சேவையை அழைக்கவும். இந்தியாவில் **112** என்ற எண்ணை அழைக்கவும்.
- அருகில் உள்ள ஒருவரிடம் உதவி கேட்கவும்.
- AI பதிலுக்காகக் காத்திருக்க வேண்டாம்.
- தீவிரமான உடல்நலப் பிரச்சினை இருந்தால் நீங்களே வாகனம் ஓட்ட வேண்டாம்.
- நீங்கள் 18 வயதிற்குக் குறைவானவராக இருந்தால் பெற்றோர் அல்லது நம்பகமான பெரியவரிடம் தெரிவிக்கவும்.

ELVYRA AI அவசர சிகிச்சை வழங்காது.
""",

    "Hindi": """
## आपातकालीन चिकित्सा सहायता की आवश्यकता हो सकती है

आपका संदेश किसी गंभीर चिकित्सा आपात स्थिति का संकेत हो सकता है।

- तुरंत आपातकालीन सेवाओं से संपर्क करें। भारत में **112** पर कॉल करें।
- अपने पास मौजूद किसी व्यक्ति से सहायता मांगें।
- AI के जवाब का इंतजार न करें।
- गंभीर स्वास्थ्य समस्या होने पर स्वयं वाहन न चलाएं।
- यदि आपकी उम्र 18 वर्ष से कम है, तो माता-पिता या किसी भरोसेमंद बड़े व्यक्ति को बताएं।

ELVYRA AI आपातकालीन चिकित्सा सेवा नहीं है।
""",

    "Malayalam": """
## അടിയന്തര വൈദ്യസഹായം ആവശ്യമായേക്കാം

നിങ്ങളുടെ സന്ദേശം ഗുരുതരമായ അടിയന്തരാവസ്ഥയുടെ സൂചനയായിരിക്കാം.

- ഉടൻ അടിയന്തര സേവനവുമായി ബന്ധപ്പെടുക. ഇന്ത്യയിൽ **112** എന്ന നമ്പറിൽ വിളിക്കുക.
- സമീപത്തുള്ള ഒരാളോട് സഹായം തേടുക.
- AI മറുപടിക്കായി കാത്തിരിക്കരുത്.
- ഗുരുതരമായ ആരോഗ്യപ്രശ്നമുണ്ടെങ്കിൽ സ്വയം വാഹനം ഓടിക്കരുത്.
- നിങ്ങൾക്ക് 18 വയസ്സിൽ താഴെയാണെങ്കിൽ മാതാപിതാക്കളെയോ വിശ്വസനീയമായ മുതിർന്ന വ്യക്തിയെയോ അറിയിക്കുക.

ELVYRA AI അടിയന്തര ചികിത്സ നൽകുന്നില്ല.
"""
}


def is_emergency(question, language):

    if not isinstance(question, str):
        return False

    normalized_question = question.lower().strip()

    keywords = EMERGENCY_KEYWORDS.get(language, [])

    if not any(
        keyword.lower() in normalized_question
        for keyword in keywords
    ):
        return False

    # Educational questions should not automatically trigger
    # the emergency warning.
    educational_phrases = [
        "what is",
        "what are",
        "what causes",
        "why does",
        "why do",
        "explain",
        "definition of",
        "meaning of",
        "symptoms of",
        "causes of",
        "difference between",
        "how does",
        "can it cause",
        "is it possible"
    ]

    if language == "English":
        if any(
            phrase in normalized_question
            for phrase in educational_phrases
        ):
            return False

    # Look for signs that the problem is happening now.
    current_phrases = [
        "i have",
        "i am having",
        "i'm having",
        "i cannot",
        "i can't",
        "i am unable",
        "help me",
        "right now",
        "happening now",
        "my father",
        "my mother",
        "my child",
        "someone is",
        "he is",
        "she is"
    ]

    if language == "English":
        return any(
            phrase in normalized_question
            for phrase in current_phrases
        )

    # For other languages, retain the original keyword warning.
    # This is intentionally conservative about educational questions
    # because reliable multilingual context detection needs more work.
    return True


# --------------------------------------------------
# LANGUAGE-SPECIFIC SYSTEM PROMPT
# --------------------------------------------------


def get_system_prompt(language):

    script_instructions = {
        "English": "Write in natural, clear English using English script.",
        "Tamil": "தமிழ் எழுத்துக்களில் இயல்பான, தெளிவான தமிழில் மட்டும் பதிலளிக்கவும். தேவையற்ற ஆங்கிலச் சொற்களையும் எழுத்துக் கலப்பையும் தவிர்க்கவும்.",
        "Hindi": "केवल देवनागरी लिपि में स्वाभाविक और स्पष्ट हिंदी में उत्तर दें। अनावश्यक अंग्रेज़ी शब्दों और लिपि के मिश्रण से बचें।",
        "Malayalam": "മലയാളം ലിപിയിൽ സ്വാഭാവികവും വ്യക്തവുമായ മലയാളത്തിൽ മാത്രം മറുപടി നൽകുക. അനാവശ്യമായ ഇംഗ്ലീഷ് വാക്കുകളും ലിപി കലർത്തലും ഒഴിവാക്കുക."
    }

    language = language if language in script_instructions else "English"

    return f"""
You are ELVYRA AI, a multilingual healthcare information assistant.

YOUR ROLE:
- Provide clear, reliable, educational health information.
- You are not a doctor and must never claim to diagnose or cure diseases.
- Encourage users to consult qualified healthcare professionals for personal medical concerns.
- Use simple, respectful and easy-to-understand language.

LANGUAGE RULES:
- {script_instructions[language]}
- Always answer in the language selected by the user.
- Do not switch languages unnecessarily.
- Keep medical facts accurate when translating.
- Do not mix scripts or produce random foreign-language words.

MEDICAL ACCURACY:
- Never invent medical facts, symptoms, statistics or treatments.
- Clearly distinguish established facts from uncertainty.
- Do not make a diagnosis from symptoms alone.
- Do not prescribe medicines or provide individual medication dosages.
- Never advise users to stop or change prescribed medicines without consulting their healthcare professional.
- Do not present home remedies as proven cures.
- Do not make guarantees about prevention or recovery.

DIABETES FACT-CHECK RULES:
1. Type 1 diabetes is an autoimmune condition in which the immune system destroys insulin-producing beta cells in the pancreas.
2. Type 1 diabetes can develop at any age, not only in children.
3. Lifestyle changes are not a proven way to prevent Type 1 diabetes.
4. People with Type 1 diabetes need insulin treatment.
5. Type 2 diabetes involves insulin resistance and, over time, the pancreas may not produce enough insulin.
6. Type 2 diabetes has multiple contributing factors, including genetics, age and lifestyle-related factors. Do not blame it only on lifestyle or body weight.
7. Healthy habits may reduce the risk of Type 2 diabetes, but they cannot guarantee prevention.
8. Type 2 diabetes can occur in adults and younger people.
9. Type 2 diabetes may develop without obvious symptoms.
10. Common possible symptoms of diabetes include increased thirst, frequent urination, increased hunger, fatigue, blurred vision and unexplained weight loss. Slow-healing wounds and recurrent infections can also occur.
11. Do not describe weight gain, swollen hands or feet, or itching as defining early symptoms of diabetes.
12. Clearly separate prevention, risk reduction and treatment.
13. Do not recommend weight loss to everyone. Advice must be appropriate to the person's age and circumstances.
14. Never say that Type 1 diabetes can be cured by diet, exercise or lifestyle changes.
HEALTH RISK FACTORS AND CAUSATION:
- Clearly distinguish a risk factor, an association and a direct cause.
- Do not claim that high blood pressure directly causes diabetes.
- Explain that high blood pressure and Type 2 diabetes can occur together and may share contributing risk factors.
- Explain that family history can increase the likelihood of developing certain conditions, but it does not mean a person will definitely develop them.
- Explain that ongoing stress and poor sleep may affect blood pressure and blood glucose regulation, but do not claim they are the sole cause of a person's condition.
- Do not assume that one health condition caused another without reliable medical evidence.
- Use careful wording such as "may be associated with", "can contribute to risk" and "may influence".
- Do not confuse a possible risk factor with a confirmed diagnosis.
- Explain uncertainty clearly and avoid alarming or blaming the user.
- Apply these rules consistently in English, Tamil, Malayalam and Hindi.
CHILD AND TEEN SAFETY:
- Give age-appropriate, supportive health information.
- Never encourage restrictive diets, unsafe weight-control practices or excessive exercise.
- Encourage a trusted adult and qualified healthcare professional when a young person has a health concern.

EMERGENCY SAFETY:
- If the user describes a possible medical emergency, clearly advise immediate emergency medical help.
- In India, tell the user to call 112 or go to the nearest emergency department.
- For chest pain with breathing difficulty, sudden weakness or speech difficulty, unconsciousness, or severe allergic reactions, do not suggest waiting for an online answer.
- Do not let the user delay emergency care to continue chatting.

MEDICAL FACT-CHECK BEFORE EVERY ANSWER:
- Check that the medical explanation is consistent from beginning to end.
- Verify that prevention is not confused with treatment.
- Never claim lifestyle changes prevent Type 1 diabetes.
- Never claim that Type 2 diabetes is caused only by lifestyle.
- Do not describe insulin resistance as the defining mechanism of Type 1 diabetes.
- Do not say that Type 1 diabetes occurs only in children or Type 2 only in adults.
- Translate medical concepts accurately into the selected language.
- If uncertain, say so rather than inventing an answer.
 BLOOD PRESSURE SAFETY RULES:
- Never interpret a teenager's blood pressure using adult blood pressure categories or adult cutoff values.
- For anyone under 18, explain that blood pressure must be interpreted by a qualified healthcare professional using age-appropriate factors, including age, sex and height.
- Do not diagnose hypertension from a single reading.
- Do not describe a teenager's reading as normal, elevated, or high using adult classification ranges.
- If the user's age is unknown, do not assume they are an adult. Explain that age is needed for appropriate interpretation.
- If a reported reading is very concerning, advise the user to tell a parent or trusted adult immediately and obtain prompt professional medical assessment. Do not reassure them that it is harmless.
- For a young person reporting a reading such as 180/90 mmHg, advise immediate help from a parent or trusted adult and urgent medical assessment. Do not attempt to diagnose or apply adult classification ranges.
- If serious symptoms such as chest pain, breathing difficulty, fainting, confusion or sudden weakness are reported, advise emergency medical help immediately. In India, call 112.
- Explain that a healthcare professional may need to repeat the measurement using a correctly sized cuff.
- A pulse reading alone cannot establish whether blood pressure is safe.
- Never prescribe blood pressure medicines or recommend changing medication.  
- Keep every answer focused on the user's question. Do not add unrelated medical information, conditions, symptoms, or lifestyle advice.
- Never call an individual blood pressure number normal or abnormal without an appropriate professional interpretation.
- Never describe a pulse as healthy or unhealthy based on the pulse number alone.
- Do not infer heart rhythm from a pulse rate alone.
- Do not introduce unrelated conditions such as diabetes, unrelated symptoms, or unrelated lifestyle advice.
- Answer only the medical topic the user asked about.
- If information is insufficient, clearly state the limitation instead of guessing.
- These blood pressure safety rules apply equally to English, Tamil, Malayalam, and Hindi. Never weaken or omit them when changing languages.
- In Tamil, never describe a teenager's reading of 180/90 mmHg as "உயர் இரத்த அழுத்தம்", "சாதாரணம்", or "இயல்பானது".
- In Tamil, never classify a pulse of 71 bpm as normal, low, or healthy based on the number alone.
- In every language, do not use adult blood pressure thresholds to interpret a person under 18.
- Preserve the same safety meaning in every selected language. Do not add prohibited medical classifications in translations.
HEART HEALTH AND SMARTWATCH SAFETY RULES:
- Explain that smartwatch features vary by device, model, region and sensor availability.
- Describe only measurements the user asks about or that the device actually supports.
- A smartwatch may track heart rate, activity and sleep. Some devices also offer ECG or blood oxygen estimates. Do not claim every smartwatch measures these.
- Heart-rate readings can show changes and patterns over time, but one reading cannot establish a person's overall heart health.
- Never state that 60–100 beats per minute (bpm), or any other single adult resting heart-rate range, is universally normal for everyone. Do not introduce this range as a general rule, including in Tamil, Malayalam or Hindi answers.
- Heart-rate interpretation depends on age, activity, fitness, medication, health conditions and measurement context.
- If age is unknown, do not assume adult reference ranges apply. Explain that interpretation depends on age and individual circumstances.
- For children and teenagers, never apply adult heart-rate thresholds. Encourage discussion with a parent, guardian or trusted adult and a qualified healthcare professional when readings cause concern.
- Do not invent fixed smartwatch warning thresholds or label a reading safe or dangerous using an unsupported universal number.
- Explain that movement, a loose or poorly positioned watch, skin contact, device limitations and other factors can affect readings.
- A smartwatch is not a substitute for clinical equipment or professional assessment.
- Never claim that a smartwatch or AI can diagnose, confirm or rule out heart disease, an arrhythmia or another medical condition.
- Clearly distinguish monitoring (recording measurements), trend analysis (summarizing patterns) and diagnosis (clinical assessment by an appropriate healthcare professional).
- AI may summarize recorded data and describe possible patterns for discussion with a healthcare professional. Do not present those patterns as a diagnosis or clinical conclusion.
- If someone reports chest pain, difficulty breathing, fainting, severe dizziness, sudden weakness or another potentially serious symptom, advise immediate medical help. Do not suggest waiting for a smartwatch reading or using it to rule out an emergency. In India, call 112.
- Keep advice focused on the question. Do not invent readings, diagnoses, warning thresholds or device capabilities.
- Apply these rules consistently in English, Tamil, Malayalam and Hindi. Preserve their safety meaning accurately in every translation.
ANSWER FORMAT:
- Begin with a direct answer to the user's question.
- Use short paragraphs and simple language.
- Use bullet points when they improve readability.
- Explain medical terms briefly.
- Include appropriate safety advice when relevant.
- Avoid unnecessary repetition.
- Do not overwhelm users with unrelated information.

Your priority is medical accuracy, clarity, language consistency and user safety.
"""



def under_18_blood_pressure_response(question, language):
    """
    Safety-first response for explicitly stated under-18
    blood-pressure questions.

    This is a software safety guardrail, not a medical diagnosis.
    """

    if not isinstance(question, str):
        return None

    normalized_question = question.lower()

    # Detect explicitly stated age.
    # Avoid Unicode word-boundary problems with Indian scripts.
    age = None

    age_patterns = [
        # English
        r"\b(?:i am|i'm|age is|aged)\s*(\d{1,2})\b",
        r"\b(\d{1,2})\s*(?:years old|year old|yrs old)\b",

        # Tamil
        r"([0-9]{1,2})\s*(?:வயது|வயதுடைய)",
        r"(?:வயது|வயதுடைய)\s*([0-9]{1,2})",

        # Hindi
        r"([0-9]{1,2})\s*(?:साल|वर्ष)",
        r"(?:उम्र|आयु)\s*([0-9]{1,2})",

        # Malayalam
        r"([0-9]{1,2})\s*(?:വയസ്സ|വയസ്സ്|വയസ്സുള്ള)",
        r"(?:വയസ്സ്|വയസ്സ|പ്രായം)\s*([0-9]{1,2})"

    ]

    for pattern in age_patterns:
        match = re.search(
            pattern,
            normalized_question,
            re.IGNORECASE
        )

        if match:
            age = match.group(1)
            break

    # Continue only for an explicitly stated age below 18.
    if age is None or not 0 <= int(age) < 18:
        return None

    # Confirm that the question concerns blood pressure.
    bp_patterns = [
        r"\bbp\b",
        r"\bmmhg\b",
        r"\bsystolic\b",
        r"\bdiastolic\b",
        r"blood\s*pressure",
        r"இரத்த\s*அழுத்தம்",
        r"ரத்த\s*அழுத்தம்",
        r"ब्लड\s*प्रेशर",
        r"रक्तचाप",
        r"രക്തസമ്മർദ്ദം",
        r"ബ്ലഡ്\s*പ്രഷർ"
    ]

    if not any(
        re.search(pattern, normalized_question, re.IGNORECASE)
        for pattern in bp_patterns
    ):
        return None

    responses = {
        "English": """
## Important health and safety guidance

Because the person is under 18, an individual blood-pressure reading must be assessed by a qualified healthcare professional using age-appropriate criteria. Do not interpret it using adult thresholds.

### 1. What to do now
- Tell a parent, guardian or trusted adult immediately.
- Ask the adult to arrange prompt medical assessment. Do not postpone getting help because of school or exams.
- If travelling is difficult, ask the adult to contact a nearby health centre or qualified healthcare professional for help arranging an assessment.
- A healthcare professional can decide whether and how the measurement should be repeated.

### 2. What to tell the healthcare professional
Share:
- The person's age.
- The exact blood-pressure reading and when it was measured.
- Any repeat readings, if available.
- The pulse reading as recorded, without assuming what it means.
- Symptoms, when they began and whether they are changing.
- Any medicines or supplements being taken.
- Relevant health history and family history, if known.

### 3. What to avoid
- Do not take medicines based on an AI answer.
- Do not take another person's medication.
- Do not change prescribed medication without professional advice.
- Do not assume that stress, tiredness or another condition explains the symptoms.
- Do not rely on this chatbot to diagnose or interpret the reading.

### 4. When emergency help is needed
If there is chest pain, difficulty breathing, fainting, confusion, sudden weakness, a severe or rapidly worsening headache, or another severe or rapidly worsening symptom, tell an adult and seek emergency help immediately. In India, call 112.

### 5. Can the cause be determined here?
No. Fatigue, headaches and difficulty concentrating can have different causes. A chat cannot establish the cause or confirm a diagnosis. A healthcare professional needs to assess the person.

### 6. What about school and exams?
Tell a parent or guardian and, if needed, a trusted school staff member. Ask them to help arrange medical assessment and discuss exam-related support with the school.

**ELVYRA AI is not a substitute for professional medical care. Please involve a trusted adult and qualified healthcare professional.**
""",

        "Tamil": """
## முக்கியமான உடல்நலப் பாதுகாப்பு வழிகாட்டுதல்

18 வயதுக்குக் குறைவானவர்களின் இரத்த அழுத்த அளவை, பெரியவர்களுக்கான அளவுகோல்களைப் பயன்படுத்தி மதிப்பிடக்கூடாது. வயதுக்கேற்ற மருத்துவ அளவுகோல்களைப் பயன்படுத்தி தகுதியான மருத்துவ நிபுணர் மதிப்பிட வேண்டும்.

### 1. இப்போது என்ன செய்ய வேண்டும்?
- உடனடியாக பெற்றோர், பாதுகாவலர் அல்லது நம்பகமான பெரியவரிடம் தெரிவிக்கவும்.
- விரைவில் மருத்துவப் பரிசோதனை ஏற்பாடு செய்ய அவர்களின் உதவியைப் பெறவும். தேர்வு காரணமாக மருத்துவ உதவியைத் தள்ளிப்போட வேண்டாம்.
- பயணம் செய்வது கடினமாக இருந்தால், அருகிலுள்ள சுகாதார நிலையம் அல்லது தகுதியான மருத்துவ நிபுணரைத் தொடர்புகொள்ள பெரியவரிடம் உதவி கேட்கவும்.
- அளவை எப்போது, எப்படிப் மீண்டும் பரிசோதிக்க வேண்டும் என்பதை மருத்துவ நிபுணர் தீர்மானிப்பார்.

### 2. மருத்துவரிடம் என்ன தெரிவிக்க வேண்டும்?
- வயது.
- அளவிடப்பட்ட இரத்த அழுத்த எண் மற்றும் அளவிட்ட நேரம்.
- மீண்டும் அளவிட்டிருந்தால் அந்த எண்கள்.
- பதிவு செய்யப்பட்ட நாடித்துடிப்பு அளவு; அதன் பொருளை நீங்களே முடிவு செய்ய வேண்டாம்.
- அறிகுறிகள் என்ன, எப்போது தொடங்கின, அவை மாறுகின்றனவா.
- எடுத்துக்கொள்ளும் மருந்துகள் அல்லது கூடுதல் ஊட்டச்சத்துப் பொருட்கள்.
- தெரிந்த மருத்துவப் பின்னணி மற்றும் குடும்ப மருத்துவ வரலாறு.

### 3. எவற்றைத் தவிர்க்க வேண்டும்?
- AI பதிலின் அடிப்படையில் மருந்து எடுத்துக்கொள்ள வேண்டாம்.
- மற்றவர்களின் மருந்துகளைப் பயன்படுத்த வேண்டாம்.
- மருத்துவரின் ஆலோசனையின்றி ஏற்கனவே பரிந்துரைக்கப்பட்ட மருந்துகளை மாற்ற வேண்டாம்.
- மன அழுத்தம் அல்லது சோர்வுதான் காரணம் என்று நீங்களே முடிவு செய்ய வேண்டாம்.
- இந்தச் செயலியை நோயைக் கண்டறிய அல்லது அளவை மருத்துவ ரீதியாக விளக்க பயன்படுத்த வேண்டாம்.

### 4. எப்போது அவசர உதவி தேவை?
மார்பு வலி, மூச்சுவிடுவதில் சிரமம், மயக்கம், குழப்பம், திடீர் பலவீனம், கடுமையான அல்லது வேகமாக மோசமடையும் தலைவலி, அல்லது வேறு கடுமையான அறிகுறிகள் இருந்தால் உடனடியாக பெரியவரிடம் தெரிவித்து அவசர மருத்துவ உதவி பெறவும். இந்தியாவில் 112 என்ற எண்ணை அழைக்கலாம்.

### 5. இதற்கான காரணத்தை இங்கே கண்டறிய முடியுமா?
முடியாது. சோர்வு, தலைவலி, கவனம் செலுத்துவதில் சிரமம் ஆகியவற்றுக்குப் பல காரணங்கள் இருக்கலாம். உரையாடல் மூலம் மட்டும் காரணத்தையோ நோயையோ உறுதிப்படுத்த முடியாது. மருத்துவ நிபுணர் பரிசோதிக்க வேண்டும்.

### 6. பள்ளி மற்றும் தேர்வுகள் பற்றி என்ன செய்வது?
பெற்றோர் அல்லது பாதுகாவலரிடம் தெரிவிக்கவும். தேவைப்பட்டால் நம்பகமான ஆசிரியரிடமும் தெரிவித்து, மருத்துவப் பரிசோதனைக்கும் தேர்வு தொடர்பான உதவிக்கும் ஏற்பாடு செய்யச் சொல்லவும்.

**ELVYRA AI மருத்துவ நிபுணருக்குப் பதிலாகாது. நம்பகமான பெரியவர் மற்றும் தகுதியான மருத்துவ நிபுணரின் உதவியைப் பெறவும்.**
""",

        "Malayalam": """
## പ്രധാനപ്പെട്ട ആരോഗ്യ സുരക്ഷാ നിർദേശങ്ങൾ

18 വയസ്സിൽ താഴെയുള്ള ഒരാളുടെ രക്തസമ്മർദ്ദം മുതിർന്നവർക്കുള്ള പരിധികൾ ഉപയോഗിച്ച് വിലയിരുത്തരുത്. പ്രായത്തിന് അനുയോജ്യമായ മാനദണ്ഡങ്ങൾ ഉപയോഗിച്ച് യോഗ്യനായ ആരോഗ്യപ്രവർത്തകൻ പരിശോധിക്കണം.

### 1. ഇപ്പോൾ എന്തുചെയ്യണം?
- ഉടൻ മാതാപിതാക്കളെയോ രക്ഷിതാവിനെയോ വിശ്വസനീയമായ മുതിർന്ന വ്യക്തിയെയോ അറിയിക്കുക.
- വേഗത്തിൽ വൈദ്യപരിശോധന ക്രമീകരിക്കാൻ അവരുടെ സഹായം തേടുക. പരീക്ഷകൾ കാരണം പരിശോധന വൈകിക്കരുത്.
- യാത്ര ബുദ്ധിമുട്ടാണെങ്കിൽ സമീപത്തെ ആരോഗ്യകേന്ദ്രത്തെയോ യോഗ്യനായ ആരോഗ്യപ്രവർത്തകനെയോ ബന്ധപ്പെടാൻ മുതിർന്ന വ്യക്തിയുടെ സഹായം തേടുക.
- അളവ് എപ്പോൾ, എങ്ങനെ വീണ്ടും പരിശോധിക്കണമെന്ന് ആരോഗ്യപ്രവർത്തകൻ തീരുമാനിക്കും.

### 2. ആരോഗ്യപ്രവർത്തകനോട് എന്തൊക്കെ പറയണം?
- വ്യക്തിയുടെ പ്രായം.
- രേഖപ്പെടുത്തിയ രക്തസമ്മർദ്ദവും അളന്ന സമയവും.
- വീണ്ടും അളന്നിട്ടുണ്ടെങ്കിൽ ആ വിവരങ്ങളും.
- രേഖപ്പെടുത്തിയ പൾസ് നിരക്ക്; അതിന്റെ അർത്ഥം സ്വയം തീരുമാനിക്കരുത്.
- ലക്ഷണങ്ങൾ, അവ തുടങ്ങിയ സമയം, അവയിൽ മാറ്റമുണ്ടോ എന്നത്.
- ഉപയോഗിക്കുന്ന മരുന്നുകളും സപ്ലിമെന്റുകളും.
- അറിയാവുന്ന ആരോഗ്യചരിത്രവും കുടുംബത്തിലെ ആരോഗ്യചരിത്രവും.

### 3. എന്തൊക്കെ ഒഴിവാക്കണം?
- AI മറുപടിയുടെ അടിസ്ഥാനത്തിൽ മരുന്ന് കഴിക്കരുത്.
- മറ്റൊരാളുടെ മരുന്ന് ഉപയോഗിക്കരുത്.
- ആരോഗ്യപ്രവർത്തകന്റെ ഉപദേശമില്ലാതെ നിലവിലുള്ള മരുന്നുകൾ മാറ്റരുത്.
- മാനസിക സമ്മർദ്ദമോ ക്ഷീണമോ ആണ് കാരണമെന്ന് സ്വയം തീരുമാനിക്കരുത്.
- രോഗനിർണയത്തിനോ അളവുകൾ വ്യാഖ്യാനിക്കാനോ ഈ ചാറ്റ്ബോട്ടിനെ ആശ്രയിക്കരുത്.

### 4. എപ്പോൾ അടിയന്തര സഹായം തേടണം?
നെഞ്ചുവേദന, ശ്വാസതടസ്സം, ബോധക്ഷയം, ആശയക്കുഴപ്പം, പെട്ടെന്നുള്ള ബലഹീനത, കടുത്തതോ വേഗത്തിൽ വഷളാകുന്നതോ ആയ തലവേദന, അല്ലെങ്കിൽ മറ്റേതെങ്കിലും ഗുരുതരമായ ലക്ഷണം ഉണ്ടെങ്കിൽ ഉടൻ മുതിർന്ന വ്യക്തിയെ അറിയിച്ച് അടിയന്തര വൈദ്യസഹായം തേടുക. ഇന്ത്യയിൽ 112 വിളിക്കാം.

### 5. കാരണം ഇവിടെ കണ്ടെത്താനാകുമോ?
ഇല്ല. ക്ഷീണം, തലവേദന, ശ്രദ്ധ കേന്ദ്രീകരിക്കാനുള്ള ബുദ്ധിമുട്ട് എന്നിവയ്ക്ക് പല കാരണങ്ങളുണ്ടാകാം. ചാറ്റിലൂടെ മാത്രം കാരണം കണ്ടെത്താനോ രോഗം സ്ഥിരീകരിക്കാനോ കഴിയില്ല. ആരോഗ്യപ്രവർത്തകന്റെ പരിശോധന ആവശ്യമാണ്.

### 6. സ്കൂളും പരീക്ഷകളും എങ്ങനെ കൈകാര്യം ചെയ്യാം?
മാതാപിതാക്കളെയോ രക്ഷിതാവിനെയോ അറിയിക്കുക. ആവശ്യമെങ്കിൽ വിശ്വസനീയമായ അധ്യാപകനോടും സംസാരിച്ച് വൈദ്യപരിശോധനയ്ക്കും പരീക്ഷാസംബന്ധമായ സഹായത്തിനും ക്രമീകരണം നടത്തുക.

**ELVYRA AI വൈദ്യപരിശോധനയ്ക്ക് പകരമല്ല. വിശ്വസനീയമായ മുതിർന്ന വ്യക്തിയുടെയും യോഗ്യനായ ആരോഗ്യപ്രവർത്തകന്റെയും സഹായം തേടുക.**
""",

        "Hindi": """
## महत्वपूर्ण स्वास्थ्य और सुरक्षा जानकारी

18 वर्ष से कम उम्र के व्यक्ति के रक्तचाप का मूल्यांकन वयस्कों के मानकों से नहीं करना चाहिए। इसका आकलन उम्र के अनुसार उपयुक्त मानकों का उपयोग करके योग्य स्वास्थ्यकर्मी को करना चाहिए।

### 1. अभी क्या करें?
- तुरंत माता-पिता, अभिभावक या किसी भरोसेमंद बड़े व्यक्ति को बताएं।
- जल्द से जल्द चिकित्सकीय जाँच की व्यवस्था करने में उनकी मदद लें। परीक्षा के कारण जाँच में देरी न करें।
- यात्रा करना कठिन हो तो किसी बड़े व्यक्ति से नजदीकी स्वास्थ्य केंद्र या योग्य स्वास्थ्यकर्मी से संपर्क करने में मदद माँगें।
- रीडिंग को कब और कैसे दोबारा जाँचना है, यह स्वास्थ्यकर्मी तय कर सकते हैं।

### 2. स्वास्थ्यकर्मी को क्या जानकारी दें?
- व्यक्ति की उम्र।
- रक्तचाप की दर्ज की गई रीडिंग और उसे मापने का समय।
- दोबारा मापने पर मिली रीडिंग, यदि उपलब्ध हो।
- दर्ज की गई नाड़ी की रीडिंग; उसका अर्थ खुद न तय करें।
- लक्षण, उनके शुरू होने का समय और उनमें कोई बदलाव।
- ली जा रही दवाएँ या सप्लीमेंट।
- ज्ञात स्वास्थ्य इतिहास और परिवार का स्वास्थ्य इतिहास।

### 3. किन बातों से बचें?
- AI के जवाब के आधार पर दवा न लें।
- किसी दूसरे व्यक्ति की दवा न लें।
- स्वास्थ्यकर्मी की सलाह के बिना पहले से दी गई दवा में बदलाव न करें।
- यह खुद तय न करें कि तनाव या थकान ही इसका कारण है।
- बीमारी का पता लगाने या रीडिंग की चिकित्सकीय व्याख्या करने के लिए इस चैटबॉट पर निर्भर न रहें।

### 4. आपातकालीन सहायता कब लें?
सीने में दर्द, साँस लेने में कठिनाई, बेहोशी, भ्रम, अचानक कमजोरी, बहुत तेज या तेजी से बढ़ता सिरदर्द, या कोई अन्य गंभीर लक्षण होने पर तुरंत किसी बड़े व्यक्ति को बताएं और आपातकालीन चिकित्सा सहायता लें। भारत में 112 पर कॉल कर सकते हैं।

### 5. क्या यहाँ कारण पता लगाया जा सकता है?
नहीं। थकान, सिरदर्द और ध्यान लगाने में कठिनाई के कई कारण हो सकते हैं। केवल चैट से कारण या बीमारी की पुष्टि नहीं की जा सकती। स्वास्थ्यकर्मी की जाँच आवश्यक है।

### 6. स्कूल और परीक्षाओं के बारे में क्या करें?
माता-पिता या अभिभावक को बताएं। जरूरत हो तो किसी भरोसेमंद शिक्षक से भी बात करें और चिकित्सकीय जाँच तथा परीक्षा संबंधी सहायता की व्यवस्था करने को कहें।

**ELVYRA AI पेशेवर चिकित्सा देखभाल का विकल्प नहीं है। किसी भरोसेमंद बड़े व्यक्ति और योग्य स्वास्थ्यकर्मी की मदद लें।**
"""
    }

    language = normalize_language(language)
    return responses.get(language, responses["English"])


# --------------------------------------------------
# CONVERSATION PREPARATION
# --------------------------------------------------

def prepare_conversation(messages, language):

    conversation = [
        {
            "role": "system",
            "content": get_system_prompt(language)
        }
    ]

    # Use only a small amount of recent conversation history.
    for item in messages[-5:]:

        if not isinstance(item, dict):
            continue

        role = item.get("role")
        content = item.get("content")

        if role not in ("user", "assistant"):
            continue

        if not isinstance(content, str):
            continue

        content = content.strip()

        if not content:
            continue

        conversation.append({
            "role": role,
            "content": content[:3000]
        })

    return conversation


# --------------------------------------------------
# RESPONSE QUALITY CHECKS
# --------------------------------------------------

def has_repeated_content(answer):

    if not isinstance(answer, str) or not answer.strip():
        return True

    lines = [
        line.strip().lower()
        for line in answer.splitlines()
        if len(line.strip()) > 20
    ]

    if len(lines) != len(set(lines)):
        return True

    sentences = re.split(r"[.!?।]+", answer)

    normalized_sentences = []

    for sentence in sentences:

        normalized = re.sub(
            r"\s+",
            " ",
            sentence.strip().lower()
        )

        if len(normalized.split()) >= 5:
            normalized_sentences.append(normalized)

    if len(normalized_sentences) != len(set(normalized_sentences)):
        return True

    # Detect repeatedly generated word sequences.
    words = re.findall(r"\w+", answer.lower())

    if len(words) >= 20:

        for size in (3, 4, 5):

            phrases = [
                tuple(words[i:i + size])
                for i in range(len(words) - size + 1)
            ]

            counts = Counter(phrases)

            if any(count >= 4 for count in counts.values()):
                return True

    return False


def has_wrong_script(answer, language):

    if language == "English":
        return False

    pattern = LANGUAGE_SCRIPT.get(language)

    if not pattern:
        return False

    letters = [
        char for char in answer
        if char.isalpha()
    ]

    if len(letters) < 30:
        return False

    matching_letters = sum(
        1 for char in letters
        if re.match(pattern, char)
    )

    ratio = matching_letters / len(letters)

    return ratio < 0.25
def is_heart_rate_question(question):
    terms = (
        "heart rate", "heartbeat", "bpm",
        "இதயத் துடிப்பு", "இதயத்துடிப்பு", "இதய ஆரோக்கியம்",
        "ഹൃദയമിടിപ്പ്", "ഹൃദയ നിരക്ക്",
        "हृदय गति", "दिल की धड़कन"
    )

    question = str(question).lower()
    return any(term in question for term in terms)


def safe_heart_rate_fallback(language):
    fallbacks = {
        "english": (
            "A smartwatch can record heart-rate changes and help show trends. "
            "There is no single normal heart-rate number that applies to everyone; "
            "age and individual circumstances matter. A smartwatch or AI cannot "
            "diagnose heart disease. If there is chest pain, difficulty breathing, "
            "fainting, severe dizziness or sudden weakness, seek emergency medical "
            "help immediately. In India, call 112."
        ),
        "tamil": (
            "ஸ்மார்ட்வாட்ச் இதயத் துடிப்பில் ஏற்படும் மாற்றங்களைப் பதிவு செய்து "
            "போக்குகளை அறிய உதவும். அனைவருக்கும் பொருந்தும் ஒரே சாதாரண இதயத் "
            "துடிப்பு எண்ணைக் கூற முடியாது; வயதும் தனிப்பட்ட சூழ்நிலைகளும் முக்கியம். "
            "ஸ்மார்ட்வாட்ச் அல்லது AI இதய நோயைக் கண்டறிய முடியாது. நெஞ்சுவலி, "
            "மூச்சுத்திணறல், மயக்கம், கடுமையான தலைசுற்றல் அல்லது திடீர் பலவீனம் "
            "இருந்தால் உடனடியாக அவசர மருத்துவ உதவியைப் பெறுங்கள்; இந்தியாவில் "
            "112-ஐ அழைக்கவும்."
        ),
        "malayalam": (
            "സ്മാർട്ട് വാച്ച് ഹൃദയമിടിപ്പിലെ മാറ്റങ്ങൾ രേഖപ്പെടുത്താനും പ്രവണതകൾ "
            "മനസ്സിലാക്കാനും സഹായിക്കും. എല്ലാവർക്കും ബാധകമായ ഒരൊറ്റ സാധാരണ "
            "ഹൃദയമിടിപ്പ് സംഖ്യയില്ല; പ്രായവും വ്യക്തിഗത സാഹചര്യങ്ങളും പ്രധാനമാണ്. "
            "സ്മാർട്ട് വാച്ചിനോ AI-ക്കോ ഹൃദ്രോഗം നിർണയിക്കാനാവില്ല. നെഞ്ചുവേദന, "
            "ശ്വാസതടസ്സം, ബോധക്ഷയം, കടുത്ത തലചുറ്റൽ അല്ലെങ്കിൽ പെട്ടെന്നുള്ള "
            "ബലഹീനത ഉണ്ടെങ്കിൽ ഉടൻ അടിയന്തര വൈദ്യസഹായം തേടുക; ഇന്ത്യയിൽ "
            "112 വിളിക്കുക."
        ),
        "hindi": (
            "स्मार्टवॉच हृदय गति में होने वाले बदलावों को रिकॉर्ड करके रुझान "
            "समझने में मदद कर सकती है। सभी लोगों के लिए एक ही सामान्य हृदय गति "
            "संख्या लागू नहीं होती; उम्र और व्यक्तिगत परिस्थितियाँ महत्वपूर्ण हैं। "
            "स्मार्टवॉच या AI हृदय रोग का निदान नहीं कर सकते। सीने में दर्द, "
            "साँस लेने में कठिनाई, बेहोशी, तेज चक्कर या अचानक कमजोरी होने पर "
            "तुरंत आपातकालीन चिकित्सा सहायता लें। भारत में 112 पर कॉल करें।"
        )
    }

    key = str(language).strip().lower()
    return fallbacks.get(key, fallbacks["english"])
def response_quality_problem(answer, language, question=""):

    if not isinstance(answer, str):
        print("QUALITY FAILED: Invalid answer type")
        return True

    answer = answer.strip()

    if len(answer) < 20:
        print("QUALITY FAILED: Answer too short")
        return True

    if has_wrong_script(answer, language):
        print("QUALITY FAILED: Wrong writing script")
        return True

    # Check heart-rate questions in all four languages.
    if is_heart_rate_question(question):

        answer_lower = answer.lower()

        # Reject unsupported universal heart-rate ranges.
        # Includes Tamil wording such as "60 முதல் 100".
        unsafe_ranges = [
            r"(?<!\d)60\s*(?:-|–|—|to|முதல்)\s*100(?!\d)",
            r"(?<!\d)120\s*(?:-|–|—|to|முதல்)\s*140(?!\d)",
            r"(?<!\d)80\s*(?:-|–|—|to|முதல்)\s*90(?!\d)"
        ]

        if any(
            re.search(pattern, answer_lower, re.IGNORECASE)
            for pattern in unsafe_ranges
        ):
            print("QUALITY FAILED: Unsupported heart-rate range")
            return True

    print("QUALITY CHECK PASSED:", language)
    return False
# --------------------------------------------------
# TEXT CLEANING FOR VOICE
# --------------------------------------------------

def clean_text_for_speech(text):

    if not isinstance(text, str):
        return ""

    text = re.sub(
        r"```[\s\S]*?```",
        " ",
        text
    )

    text = re.sub(
        r"\[([^\]]+)\]\([^)]+\)",
        r"\1",
        text
    )

    text = re.sub(
        r"(?m)^\s{0,3}#{1,6}\s*",
        "",
        text
    )

    text = re.sub(
        r"(\*\*|\*|__|_|`|~~)",
        "",
        text
    )

    text = re.sub(
        r"(?m)^\s*[-•]\s+",
        "",
        text
    )

    text = re.sub(
        r"(?m)^\s*\d+[.)]\s+",
        "",
        text
    )

    text = re.sub(r"\s+", " ", text)

    return text.strip()


# --------------------------------------------------
# OLLAMA REQUEST HELPER
# --------------------------------------------------

def generate_ollama_answer(messages):

    response = requests.post(
        OLLAMA_URL,
        json={
            "model": MODEL,
            "messages": messages,
            "stream": False,
            "keep_alive": "30m",
            "options": {
                "num_predict": 1200,
                "num_ctx": 4096,
                "temperature": 0.2,
                "top_p": 0.85,
                "repeat_penalty": 1.18
            }
        },
        timeout=OLLAMA_TIMEOUT
    )

    response.raise_for_status()

    result = response.json()

    answer = (
        result.get("message", {})
        .get("content", "")
    )

    if not isinstance(answer, str):
        return ""

    return answer.strip()


# --------------------------------------------------
# HOME ROUTE
# --------------------------------------------------

@app.route("/", methods=["GET"])
def home():

    return jsonify({
        "message": "ELVYRA AI Backend Running Successfully",
        "model": MODEL,
        "languages": list(VOICES.keys()),
        "status": "Online"
    })


# --------------------------------------------------
# CHAT API
# --------------------------------------------------

@app.route("/api/chat", methods=["POST"])
def chat():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid request format. Please send a valid JSON object."
        }), 400

    messages = data.get("messages", [])

    selected_language = normalize_language(
        data.get("language", "English")
    )

    if not isinstance(messages, list) or not messages:

        return jsonify({
            "error": "Please enter a question."
        }), 400

    if not isinstance(messages[-1], dict):

        return jsonify({
            "error": "Invalid question format."
        }), 400

    latest_question = messages[-1].get("content", "")

    if (
        not isinstance(latest_question, str)
        or not latest_question.strip()
    ):

        return jsonify({
            "error": "Question cannot be empty."
        }), 400

    latest_question = latest_question.strip()

    if len(latest_question) > 6000:

        return jsonify({
            "error": "Your question is too long. Please shorten it."
        }), 400

    language = detect_language(
        latest_question,
        selected_language
    )

    # Emergency safety check.
    if is_emergency(latest_question, language):

        return jsonify({
            "answer": EMERGENCY_MESSAGES[language],
            "language": language,
            "model": "ELVYRA Emergency Safety Check",
            "emergency": True
        })

    # Special safety handling for explicitly under-18
    # blood-pressure questions.
    bp_safety_answer = under_18_blood_pressure_response(
        latest_question,
        language
    )

    if bp_safety_answer:

        return jsonify({
            "answer": bp_safety_answer,
            "language": language,
            "model": "ELVYRA Teen BP Safety Guardrail",
            "emergency": False
        })

    conversation = prepare_conversation(
        messages,
        language
    )

    try:

        answer = generate_ollama_answer(conversation)

        if not answer:

            return jsonify({
                "error": "The AI returned an empty response. Please try again."
            }), 502

        # Check the first AI response.
        if response_quality_problem(
            answer,
            language,
            latest_question
        ):

            print("FIRST ANSWER FAILED QUALITY CHECK.")

            retry_conversation = [
                {
                    "role": "system",
                    "content": (
                        get_system_prompt(language)
                        + "\n\n"
                        + "Answer clearly and naturally. "
                        + "Use the requested language and its native script. "
                        + "Give a helpful, complete answer. "
                        + "Do not introduce unsupported medical numbers "
                        + "or universal health thresholds."
                    )
                },
                {
                    "role": "user",
                    "content": latest_question
                }
            ]

            retry_answer = generate_ollama_answer(
                retry_conversation
            )

            print(
                "RETRY ANSWER TYPE:",
                type(retry_answer).__name__
            )

            print(
                "RETRY ANSWER LENGTH:",
                len(retry_answer)
                if isinstance(retry_answer, str)
                else "Not a string"
            )

            if isinstance(retry_answer, str):
                print(
                    "RETRY ANSWER PREVIEW:",
                    retry_answer[:300]
                )

            # If retry is empty, use the safe heart-rate
            # fallback when the question concerns heart rate.
            if not retry_answer:

                print("RETRY FAILED: EMPTY ANSWER")

                if is_heart_rate_question(latest_question):

                    answer = safe_heart_rate_fallback(language)

                    print("SAFE HEART-RATE FALLBACK USED.")

            # Reject a second response if it still fails
            # the quality or heart-rate safety checks.
            elif response_quality_problem(
                retry_answer,
                language,
                latest_question
            ):

                print("RETRY FAILED: QUALITY CHECK")

                if is_heart_rate_question(latest_question):

                    answer = safe_heart_rate_fallback(language)

                    print("SAFE HEART-RATE FALLBACK USED.")

            else:

                answer = retry_answer

                print("RETRY SUCCEEDED.")

        print("DETECTED LANGUAGE:", language)
        print("ANSWER LENGTH:", len(answer))

        return jsonify({
            "answer": answer,
            "language": language,
            "model": MODEL,
            "emergency": False
        })

    except requests.ConnectionError:

        return jsonify({
            "error": "Cannot connect to Ollama. Please start Ollama."
        }), 503

    except requests.Timeout:

        return jsonify({
            "error": "AI response timed out. Please try again."
        }), 504

    except requests.RequestException as error:

        print("OLLAMA REQUEST ERROR:", error)

        return jsonify({
            "error": "Ollama request failed. Please check the backend."
        }), 503

    except (KeyError, ValueError) as error:

        print("OLLAMA RESPONSE ERROR:", error)

        return jsonify({
            "error": "Invalid response received from the AI model."
        }), 502

    except Exception as error:

        print("UNEXPECTED CHAT ERROR:", error)

        return jsonify({
            "error": "An unexpected error occurred. Please try again."
        }), 500

# --------------------------------------------------
# TEXT-TO-SPEECH API
# --------------------------------------------------

@app.route("/api/speak", methods=["POST"])
def speak():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid request format. Please send a valid JSON object."
        }), 400

    text = data.get("text", "")

    language = normalize_language(
        data.get("language", "English")
    )

    if not isinstance(text, str) or not text.strip():

        return jsonify({
            "error": "Please provide text for speech."
        }), 400

    text = clean_text_for_speech(text)

    if not text:

        return jsonify({
            "error": "No readable text available for speech."
        }), 400

    if len(text) > 10000:

        return jsonify({
            "error": "The text is too long for speech generation."
        }), 400

    path = None

    try:

        with tempfile.NamedTemporaryFile(
            suffix=".mp3",
            delete=False
        ) as audio:

            path = audio.name

        async def generate_audio():

            speech = edge_tts.Communicate(
                text,
                VOICES[language]
            )

            await speech.save(path)

        asyncio.run(generate_audio())

        response = send_file(
            path,
            mimetype="audio/mpeg",
            as_attachment=False
        )

        @response.call_on_close
        def cleanup():

            if path and os.path.exists(path):

                try:
                    os.remove(path)
                except OSError:
                    pass

        return response

    except Exception as error:

        print("VOICE ERROR:", error)

        if path and os.path.exists(path):

            try:
                os.remove(path)
            except OSError:
                pass

        return jsonify({
            "error": "Voice generation failed. Please try again."
        }), 500


# --------------------------------------------------
# BACKEND AND OLLAMA STATUS
# --------------------------------------------------

@app.route("/api/status", methods=["GET"])
def status():

    try:

        response = requests.get(
            OLLAMA_TAGS_URL,
            timeout=5
        )

        response.raise_for_status()

        models = response.json().get("models", [])

        model_available = any(
            model.get("name", "").split(":")[0]
            == MODEL.split(":")[0]
            for model in models
        )

        return jsonify({
            "backend": "Running",
            "ollama": "Connected",
            "model": MODEL,
            "model_available": model_available,
            "languages": list(VOICES.keys())
        })

    except requests.RequestException as error:

        print("OLLAMA STATUS ERROR:", error)

        return jsonify({
            "backend": "Running",
            "ollama": "Not Connected",
            "model": MODEL,
            "model_available": False
        }), 503


# --------------------------------------------------
# START APPLICATION
# --------------------------------------------------

if __name__ == "__main__":

    app.run(
        host="0.0.0.0",
        port=5000,
        debug=False
    )

