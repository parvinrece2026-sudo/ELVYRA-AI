# ELVYRA AI

**A multilingual, AI-powered healthcare information assistant built for Bharat.**

ELVYRA AI makes general healthcare information more accessible through an AI-powered web application supporting four languages. It aims to make health information easier to understand through text and voice interaction.

Built for **Scaler × Flow – Build for Bharat Round 2**.

## Key Features

- **AI Health Assistant:** Ask health-related questions and receive understandable general health information.
- **Four-Language Support:** English, Tamil, Malayalam and Hindi.
- **Voice Input:** Ask questions using the website's microphone feature.
- **Text-to-Speech:** Listen to AI responses using language-specific voices.
- **Emergency Safety Guidance:** Recognizes emergency-related concerns and provides appropriate safety guidance.
- **Heart Health Information:** Provides general information about heart rate and smartwatch health monitoring, including device limitations.
- **Health Safety Guardrails:** Avoids presenting AI-generated information or smartwatch readings as medical diagnoses.
- **Responsive Interface:** Accessible through a web browser.
- **Local AI Processing:** Uses Ollama to run the Dhir 2B model locally.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite, JavaScript |
| Backend | Python, Flask |
| AI Model | Dhir 2B through Ollama |
| Voice | Edge TTS |
| Containerization | Docker |
| Deployment Setup | Docker Compose |
| Web Server | Nginx |

## Supported Languages

1. English
2. Tamil
3. Malayalam
4. Hindi

## Requirements

- Git
- Docker Desktop
- Ollama
- Internet connection for downloading the model and using Edge TTS

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/parvinrece2026-sudo/ELVYRA-AI.git
cd ELVYRA-AI
```

### 2. Download the AI model

```bash
ollama pull hf.co/dassomnath/Dhir-2B-GGUF:Q4_K_M
```

Ensure Ollama is running on your computer.

### 3. Start the application

From the project root directory:

```bash
docker compose -f docker-compose.yml up -d --build
```

### 4. Open ELVYRA AI

Visit:

**http://localhost:8080**

### 5. Check backend status

Visit:

**http://localhost:5000/api/status**

The status endpoint reports backend availability, supported languages, model availability and Ollama connectivity.

### 6. Stop the application

```bash
docker compose -f docker-compose.yml down
```

## Configuration

- Docker Compose connects the Flask backend to Ollama running on the host computer.
- The `.env.example` file documents the environment variables used by the project.
- The default local Docker setup does not require a third-party AI API key.
- Edge TTS requires an internet connection.

## Health and Safety Disclaimer

ELVYRA AI is designed for general health information and educational assistance.

- It does not replace qualified healthcare professionals.
- AI-generated responses are not medical diagnoses.
- Smartwatch readings may vary depending on the device, sensor availability and measurement conditions.
- Health information should be interpreted in the context of the individual.
- For medical emergencies in India, call **112** or seek immediate medical assistance.

## Project Impact

ELVYRA AI aims to reduce language barriers when accessing general health information by combining multilingual AI assistance, voice interaction and accessible web technology.

## Team

**Team Nova Innovators**

- Parvin R
- Prithivraj P
- Keeran A

**Event:** Scaler × Flow – Build for Bharat Round 2

