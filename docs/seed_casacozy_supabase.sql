-- =====================================================================
-- CasaCozy Bistro - Full Supabase Schema + pgvector + Sample Seed Data
-- Paste this entire file into Supabase SQL Editor and click "Run"
-- =====================================================================

-- 1. Enable pgvector for semantic RAG embeddings
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Tables
CREATE TABLE IF NOT EXISTS ban (
    ma_ban SERIAL PRIMARY KEY,
    ten_ban VARCHAR(50) NOT NULL,
    trang_thai VARCHAR(50) NOT NULL DEFAULT 'Trong'
);

CREATE TABLE IF NOT EXISTS maqr (
    qr_id SERIAL PRIMARY KEY,
    ma_ban INT UNIQUE NOT NULL,
    image_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_qr_ban FOREIGN KEY (ma_ban) REFERENCES ban(ma_ban) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS nhanvien (
    ma_nv SERIAL PRIMARY KEY,
    ho_ten VARCHAR(100) NOT NULL,
    tai_khoan VARCHAR(50) UNIQUE NOT NULL,
    mat_khau VARCHAR(255) NOT NULL,
    vai_tro VARCHAR(50) NOT NULL
);

CREATE TABLE IF NOT EXISTS nhommon (
    ma_nhom SERIAL PRIMARY KEY,
    ten_nhom VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS monan (
    ma_mon SERIAL PRIMARY KEY,
    ma_nhom INT NOT NULL,
    ten_mon VARCHAR(100) NOT NULL,
    gia NUMERIC(10, 2) NOT NULL,
    hinh_anh TEXT,
    trang_thai VARCHAR(50) NOT NULL DEFAULT 'Con mon',
    mo_ta TEXT,
    embedding vector(3072),
    CONSTRAINT fk_mon_nhom FOREIGN KEY (ma_nhom) REFERENCES nhommon(ma_nhom) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS donhang (
    ma_don SERIAL PRIMARY KEY,
    ma_ban INT NOT NULL,
    ma_nv INT,
    thoi_gian_tao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    tong_tien NUMERIC(12, 2) DEFAULT 0,
    trang_thai VARCHAR(50) NOT NULL DEFAULT 'Cho xac nhan',
    trang_thai_thanh_toan VARCHAR(50) NOT NULL DEFAULT 'Chua thanh toan',
    CONSTRAINT fk_dh_ban FOREIGN KEY (ma_ban) REFERENCES ban(ma_ban) ON DELETE CASCADE,
    CONSTRAINT fk_dh_nv FOREIGN KEY (ma_nv) REFERENCES nhanvien(ma_nv) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS chitietdonhang (
    ma_ct SERIAL PRIMARY KEY,
    ma_don INT NOT NULL,
    ma_mon INT NOT NULL,
    so_luong INT NOT NULL CHECK (so_luong > 0),
    don_gia NUMERIC(10, 2) NOT NULL,
    ghi_chu VARCHAR(255),
    CONSTRAINT fk_ct_dh FOREIGN KEY (ma_don) REFERENCES donhang(ma_don) ON DELETE CASCADE,
    CONSTRAINT fk_ct_mon FOREIGN KEY (ma_mon) REFERENCES monan(ma_mon) ON DELETE CASCADE
);

-- =====================================================================
-- 3. Seed Demo Data (Idempotent)
-- =====================================================================

-- Accounts (Password: 12345678)
INSERT INTO nhanvien (ma_nv, ho_ten, tai_khoan, mat_khau, vai_tro) VALUES
    (1, 'Quản trị viên CasaCozy', 'admin', '12345678', 'ADMIN'),
    (2, 'Quản lý Ca Trực', 'manager', '12345678', 'MANAGER')
ON CONFLICT (tai_khoan) DO NOTHING;

-- Tables
INSERT INTO ban (ma_ban, ten_ban, trang_thai) VALUES
    (1, 'Bàn 01', 'Dang phuc vu'),
    (2, 'Bàn 02', 'Dang phuc vu'),
    (3, 'Bàn 03', 'Trong'),
    (4, 'Bàn 04', 'Trong'),
    (5, 'Bàn 05', 'Trong'),
    (6, 'Bàn 06', 'Trong'),
    (7, 'Bàn 07', 'Dat truoc'),
    (8, 'Bàn 08', 'Trong')
ON CONFLICT (ma_ban) DO NOTHING;

-- Categories
INSERT INTO nhommon (ma_nhom, ten_nhom) VALUES
    (1, 'Khai vị'),
    (2, 'Món chính'),
    (3, 'Đồ uống'),
    (4, 'Tráng miệng')
ON CONFLICT (ma_nhom) DO NOTHING;

-- Menu Dishes (with crisp Unsplash food photography)
INSERT INTO monan (ma_mon, ma_nhom, ten_mon, gia, hinh_anh, trang_thai, mo_ta) VALUES
    (1, 1, 'Salad Rau Trộn Dầu Giấm', 65000, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80', 'Còn món', 'Rau xanh hữu cơ tươi mát trộn sốt dầu giấm thanh đạm, phù hợp ăn chay và không cay.'),
    (2, 1, 'Khoai Tây Chiên Phô Mai', 55000, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600&q=80', 'Còn món', 'Khoai tây chiên vàng giòn lắc bột phô mai béo ngậy, trẻ em rất thích, không cay.'),
    (3, 1, 'Súp Nấm Kem Tươi Chay', 70000, 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600&q=80', 'Còn món', 'Súp nấm hương hầm kem tươi thơm béo thanh đạm, món chay không cay.'),
    (4, 2, 'Bò Bít Tết Sốt Tiêu Đen', 185000, 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600&q=80', 'Còn món', 'Thăn bò Úc áp chảo mềm mọng ăn kèm khoai tây nghiền và sốt tiêu đen đậm đà.'),
    (5, 2, 'Mì Ý Hải Sản Sốt Ớt Cay', 145000, 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=600&q=80', 'Còn món', 'Mì Ý xào tôm mực tươi cùng sốt cà chua ớt cay nồng đặc trưng.'),
    (6, 2, 'Cơm Chiên Nấm Rau Củ Chay', 95000, 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600&q=80', 'Còn món', 'Cơm chiên hạt tơi cùng nấm đông cô, đậu hà lan và rau củ tươi, phù hợp ăn chay và không cay.'),
    (7, 2, 'Gà Nướng Mật Ong', 155000, 'https://images.unsplash.com/photo-1598103442097-8b74394b95c6?w=600&q=80', 'Còn món', 'Đùi gà nướng mật ong da giòn thịt mềm, hương vị ngọt dịu không cay.'),
    (8, 2, 'Cá Hồi Áp Chảo Sốt Chanh Dây', 210000, 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=600&q=80', 'Còn món', 'Phi lê cá hồi Na Uy áp chảo ăn kèm măng tây và sốt chanh dây thanh nhẹ, không cay.'),
    (9, 2, 'Lẩu Thái Tom Yum Cay', 290000, 'https://images.unsplash.com/photo-1548943487-a2e4e43b4853?w=600&q=80', 'Còn món', 'Lẩu Thái chua cay hải sản tôm mực nấm dành cho nhóm 2-4 người.'),
    (10, 2, 'Tôm Hùm Nướng Bơ Tỏi', 450000, 'https://images.unsplash.com/photo-1553247407-23251ce81f59?w=600&q=80', 'Hết món', 'Tôm hùm nướng phô mai bơ tỏi cao cấp (tạm hết nguyên liệu hôm nay).'),
    (11, 3, 'Trà Đào Cam Sả', 45000, 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=600&q=80', 'Còn món', 'Trà đào mát lạnh thơm dịu hương cam vàng và sả tươi.'),
    (12, 3, 'Nước Ép Dưa Hấu Tươi', 40000, 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=600&q=80', 'Còn món', 'Nước ép dưa hấu nguyên chất không đường giải nhiệt cực tốt.'),
    (13, 4, 'Bánh Flan Caramen', 35000, 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=600&q=80', 'Còn món', 'Bánh flan trứng sữa mềm mịn phủ caramen thơm ngọt.'),
    (14, 4, 'Tiramisu Cà Phê Ý', 65000, 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=600&q=80', 'Còn món', 'Bánh Tiramisu mascarpone béo mịn thoảng hương espresso.')
ON CONFLICT (ma_mon) DO NOTHING;

-- Sample Orders (for Dashboard & AI Business Copilot Analytics)
INSERT INTO donhang (ma_don, ma_ban, ma_nv, thoi_gian_tao, tong_tien, trang_thai, trang_thai_thanh_toan) VALUES
    (101, 1, 2, NOW() - INTERVAL '3 hours', 415000, 'Hoan tat', 'Da thanh toan'),
    (102, 2, 2, NOW() - INTERVAL '2 hours', 295000, 'Hoan tat', 'Da thanh toan'),
    (103, 3, 2, NOW() - INTERVAL '1 hour', 385000, 'Hoan tat', 'Da thanh toan'),
    (104, 1, 2, NOW() - INTERVAL '20 minutes', 230000, 'Dang phuc vu', 'Chua thanh toan'),
    (105, 2, NULL, NOW() - INTERVAL '10 minutes', 190000, 'Cho xac nhan', 'Chua thanh toan'),
    (106, 4, 2, NOW() - INTERVAL '4 hours', 145000, 'Da huy', 'Chua thanh toan')
ON CONFLICT (ma_don) DO NOTHING;

INSERT INTO chitietdonhang (ma_ct, ma_don, ma_mon, so_luong, don_gia, ghi_chu) VALUES
    (1, 101, 4, 2, 185000, 'Chín vừa'),
    (2, 101, 11, 1, 45000, 'Ít đá'),
    (3, 102, 7, 1, 155000, NULL),
    (4, 102, 6, 1, 95000, 'Không hành'),
    (5, 102, 11, 1, 45000, NULL),
    (6, 103, 9, 1, 290000, 'Ít cay'),
    (7, 103, 2, 1, 55000, NULL),
    (8, 103, 12, 1, 40000, NULL),
    (9, 104, 4, 1, 185000, NULL),
    (10, 104, 11, 1, 45000, NULL),
    (11, 105, 7, 1, 155000, NULL),
    (12, 105, 13, 1, 35000, NULL)
ON CONFLICT (ma_ct) DO NOTHING;

-- Sync PostgreSQL sequences so future INSERTs auto-increment cleanly
SELECT setval(pg_get_serial_sequence('ban', 'ma_ban'), COALESCE((SELECT MAX(ma_ban) FROM ban), 1));
SELECT setval(pg_get_serial_sequence('nhanvien', 'ma_nv'), COALESCE((SELECT MAX(ma_nv) FROM nhanvien), 1));
SELECT setval(pg_get_serial_sequence('nhommon', 'ma_nhom'), COALESCE((SELECT MAX(ma_nhom) FROM nhommon), 1));
SELECT setval(pg_get_serial_sequence('monan', 'ma_mon'), COALESCE((SELECT MAX(ma_mon) FROM monan), 1));
SELECT setval(pg_get_serial_sequence('donhang', 'ma_don'), COALESCE((SELECT MAX(ma_don) FROM donhang), 1));
SELECT setval(pg_get_serial_sequence('chitietdonhang', 'ma_ct'), COALESCE((SELECT MAX(ma_ct) FROM chitietdonhang), 1));
