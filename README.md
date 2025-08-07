# NexSummary

**NexSummary** is a multilingual AI-powered text summarization web application that allows users to generate concise summaries from long documents or pasted content. It supports input and output in **English**, **Hindi**, and **Kannada**, and includes features like **translation**, **text-to-speech**, and **PDF download**.

---

## 🔍 Features

- 🧠 **AI-Powered Summarization** using Facebook’s BART Transformer
- 📚 **Multilingual Support** – English, Hindi, Kannada (input & output)
- 🧩 **Chunking Mechanism** for handling large documents efficiently
- 📄 Upload PDF files or ✍️ Paste raw text
- 🗣️ **Text-to-Speech** for Hindi and Kannada
- ⬇️ **Download Summarized Content** as PDF
- ⚡ **Responsive UI** built with React and TailwindCSS
- 🔧 **Backend** powered by Flask + HuggingFace Transformers

---

## 🛠️ Tech Stack

| Frontend            | Backend          | AI Model         | Other Integrations        |
|---------------------|------------------|------------------|----------------------------|
| React               | Flask            | Facebook BART    | HuggingFace Transformers  |
| TailwindCSS         | Flask-CORS       | Google Translate | gTTS (text-to-speech)     |

---

## 🚀 Getting Started

### Prerequisites

- Python 3.8+
- Node.js 14+
- pip & npm/yarn

---

### 1️⃣ Backend Setup (Flask)

```bash
cd backend
pip install -r requirements.txt
python app.py
