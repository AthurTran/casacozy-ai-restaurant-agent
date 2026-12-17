# 🍽️ CasaCozy AI — Hệ Thống Gọi Món Qua Mã QR Tích Hợp AI Waiter Agent & Business Copilot

Dự án ứng dụng web full-stack cho phép khách hàng quét mã QR tại bàn để xem menu, trò chuyện với **AI Waiter Agent** (tư vấn combo đa ràng buộc & thêm món vào giỏ hàng 1 chạm), đồng thời tích hợp **AI Business Copilot** giúp quản lý/chủ nhà hàng phân tích doanh thu, giờ cao điểm và đề xuất hành động theo thời gian thực.

---

## 🌐 Live Demo

| Cổng ứng dụng | Đường dẫn | Tài khoản demo / Ghi chú |
| :--- | :--- | :--- |
| **User App (Khách hàng gọi món QR + AI Waiter)** | https://casacozy-user.vercel.app/menu | Không cần đăng nhập • Bấm **✨ Trợ lý AI** để chat & thêm combo 1 chạm |
| **Admin Web (Quản trị + AI Business Copilot)** | https://casacozy-admin.vercel.app | `admin` / `12345678` • Quản lý thực đơn, bàn & QR, AI Copilot |
| **Manager Web (Quản lý ca + AI Business Copilot)** | https://casacozy-manager.vercel.app | `manager` / `12345678` • Điều phối đơn hàng, bàn ăn, AI Copilot |
| **AI Microservice API Docs (FastAPI Swagger)** | https://casacozy-ai-restaurant-agent.onrender.com/docs | Python FastAPI + Gemini 3.5 Flash-Lite + Metrics `/api/v1/metrics` |

> *Lưu ý: Backend & AI Service chạy trên gói Render Free, nên lần mở đầu tiên sau 15 phút không truy cập có thể mất ~30–45 giây để khởi động.*

---

## 🧠 Điểm Nổi Bật Về AI Engineering
* **Python FastAPI AI Microservice (`ai-service/`):** Tách biệt hoàn toàn dịch vụ AI khỏi backend nghiệp vụ, sẵn sàng đóng gói với `Dockerfile`.
* **AI Waiter Agent (Gemini 3.5 Flash-Lite + Function Calling + Hybrid RAG):** Kết hợp tìm kiếm lai (Dense Embedding `gemini-embedding-001` + Vietnamese BM25 không dấu) với các tools `search_menu`, `build_combo_for_group`, `propose_add_to_cart`.
* **Zero-Hallucination Guardrails (2 tầng):**
  * Chặn 100% tấn công Prompt Injection / thao túng giá về 0đ.
  * Đối soát trực tiếp `ma_mon`, `gia`, và `trang_thai` với thực đơn live từ Supabase (0% sai giá, 0% gợi ý món `Hết món`).
* **Smart Contextual Upsell:** Gợi ý món ăn kèm/đồ uống ngay trong giỏ hàng dựa trên nhóm món còn thiếu để tăng giá trị đơn trung bình (AOV).
* **AI Business Copilot (`admin-web` & `manager-web`):** Tách tầng tính toán KPI tài chính xác định (Python) khỏi LLM để tổng hợp báo cáo không sai số.
* **Automated Evaluation & Telemetry:** Bộ đánh giá tự động 20 kịch bản (`ai-service/eval/run_eval.py`), TTL Cache và endpoint `/api/v1/metrics` theo dõi `p50/p95 latency`, `cache hit rate`, token & chi phí.

> Xem chi tiết kiến trúc tại [docs/AI_ARCHITECTURE.md](./docs/AI_ARCHITECTURE.md).

---

## 📂 1. Cấu trúc dự án

```text
dacnpm/
├── ai-service/               # AI Microservice (Python, FastAPI, Gemini Function Calling, Hybrid RAG, Eval Suite)
├── backend/                  # API Server (Node.js, Express, TypeScript, Supabase, Socket.io)
├── frontend/
│   ├── admin-web/            # Web quản trị (Admin) + AI Business Copilot
│   ├── manager-web/          # Web điều phối (Manager/Bếp/Thu ngân) + AI Business Copilot
│   └── user-app/             # Web-app gọi món QR + AI Waiter Agent & Smart Upsell
├── docs/                     # Tài liệu thiết kế, AI Architecture, API, Database
└── README.md
```

---

## ⚡ 2. Hướng dẫn khởi chạy nhanh

### Yêu cầu hệ thống:
* **Node.js** >= 18.x
* Trình quản lý gói **npm** (đi kèm khi cài đặt Node.js)

---

### Khởi chạy Python AI Service:

```bash
# 1. Di chuyển vào thư mục ai-service
cd ai-service

# 2. Tạo môi trường ảo & cài đặt thư viện
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# 3. Tạo file .env từ mẫu và điền GEMINI_API_KEY (miễn phí tại https://aistudio.google.com/apikey)
copy .env.example .env

# 4. Khởi chạy FastAPI AI Service (cổng 8000)
uvicorn app.main:app --reload --port 8000

# 5. Chạy unit tests & bộ đánh giá AI Benchmark (20 kịch bản)
pytest -v
python eval/run_eval.py
```

* AI Service chạy mặc định tại: `http://localhost:8000` (Swagger Docs: `http://localhost:8000/docs`).
* Báo cáo đánh giá tự động được xuất tại: [ai-service/eval/benchmark_report.md](./ai-service/eval/benchmark_report.md).

---

### Khởi chạy Backend API:

```bash
# 1. Di chuyển vào thư mục backend
cd backend

# 2. Cài đặt các thư viện cần thiết
npm install

# 3. Tạo file cấu hình môi trường từ file mẫu
# Trên Linux/macOS:
cp .env.example .env
# Trên Windows PowerShell:
copy .env.example .env

# 4. Điền thông tin kết nối Supabase và JWT_SECRET vào file .env vừa tạo

# 5. Khởi chạy server ở chế độ dev
npm run dev
```

* Backend API sẽ chạy mặc định tại: `http://localhost:5000`
* Xem tài liệu chi tiết về kiến trúc và các API tại: [backend/README.md](./backend/README.md) hoặc [docs/API.md](./docs/API.md).

---

### Khởi chạy Frontend:

Mỗi ứng dụng trong thư mục `frontend/` có thể được khởi chạy độc lập:

* **Ứng dụng gọi món cho khách:**
  ```bash
  cd frontend/user-app
  npm install
  npm run dev
  ```
* **Ứng dụng quản trị (Admin):**
  ```bash
  cd frontend/admin-web
  npm install
  npm run dev
  ```
* **Ứng dụng quản lý:**
  ```bash
  cd frontend/manager-web
  npm install
  npm run dev
  ```

### Cấu hình hai cổng đăng nhập

Đặt các biến sau trong `frontend/admin-web/.env.local` và
`frontend/manager-web/.env.local` để chuyển hướng qua lại giữa hai cổng:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_ADMIN_URL=http://localhost:3000
NEXT_PUBLIC_MANAGER_URL=http://localhost:3001
```

Mặc định khi chạy local, Admin dùng cổng `3000` và Manager dùng cổng `3001`.
Khi deploy, có thể bỏ qua hai URL cổng nếu dùng domain mặc định
`https://dacnpm-admin.vercel.app` và `https://dacnpm-manager.vercel.app`, hoặc
đặt `NEXT_PUBLIC_ADMIN_URL` / `NEXT_PUBLIC_MANAGER_URL` trong cấu hình Vercel.

---

## 🔄 3. Quy trình làm việc với Git

Để tránh xảy ra xung đột khi làm việc nhóm, vui lòng xem [Hướng dẫn Git cho dự án](./docs/GIT_WORKFLOW.md).

**Các bước cơ bản trước khi bắt đầu code:**
```bash
# Cất code tạm nếu có thay đổi chưa commit
git stash

# Kéo code mới nhất từ nhánh main
git pull origin main

# Lấy lại code đang làm dở
git stash pop
```
