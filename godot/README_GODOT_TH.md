# THE FORGOTTEN REALM — Godot Mobile Foundation

ชุดทดลอง Godot แยกจากเกม Three.js เดิม เพื่อไม่ให้กระทบโปรเจกต์หลัก

## ในชุดนี้
- ฉากทดสอบ 3D และแสงพื้นฐาน
- ตัวละคร Capsule สำหรับทดสอบการเดิน
- กล้องมุมมองบุคคลที่สาม
- จอยเดินบนหน้าจอสัมผัส และปุ่มกระโดด
- ลากนิ้วด้านขวาเพื่อหมุนกล้อง
- ใช้ Godot 4 และ Compatibility renderer เพื่อเริ่มทดสอบบนมือถือ

## เปิดโปรเจกต์
1. ดาวน์โหลดโฟลเดอร์ `godot` จาก branch `godot-mobile-foundation`
2. เปิด Godot 4 Android Editor
3. Import โปรเจกต์จากโฟลเดอร์ `godot` โดยเลือกไฟล์ `project.godot`
4. เปิด `scenes/main.tscn` แล้วกด Run

## หมายเหตุ
นี่คือฐานเริ่มต้น (prototype) ยังไม่ใช่เกม open-world สำเร็จรูปหรือ APK พร้อมเผยแพร่
ทดสอบบนอุปกรณ์จริงก่อนเพิ่มระบบใหญ่ และค่อยแทน Capsule ด้วยโมเดลตัวละคร rigged ภายหลัง
