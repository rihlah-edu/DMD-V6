# Task 2 - WhatsApp Button for Teacher/Parent Login Credentials

## Task: Add WhatsApp button for teachers/parents login credentials in Admin Accounts section

### Files Modified:
1. `src/components/accounts.tsx` - Added WhatsApp button, helper functions, and updated interface
2. `src/lib/i18n/ur.ts` - Added `sendWhatsApp` and `noWhatsAppNumber` translation keys
3. `src/lib/i18n/en.ts` - Added `sendWhatsApp` and `noWhatsAppNumber` translation keys

### Changes Summary:

#### accounts.tsx:
- **Added `MessageCircle` import** from lucide-react
- **Added `username` field** to `TeacherInfo` interface (needed for WhatsApp message)
- **Added `formatPhoneForWhatsApp`** helper function - converts Pakistani phone numbers to international format (92XXXXXXXXXX) for wa.me links
- **Added `getTeacherWhatsAppUrl`** function - generates WhatsApp URL with pre-filled Urdu message containing teacher's username and plain password
- **Added `getParentWhatsAppUrl`** function - generates WhatsApp URL with pre-filled Urdu message containing student's roll number and parent password (first 3 + last 3 digits of father's phone)
- **Added green WhatsApp button** next to each teacher row (appears only if teacher has phone number)
- **Added green WhatsApp button** next to each parent row (appears only if student has fatherWhatsapp number)
- Both buttons open `https://wa.me/{phone}?text={encodedMessage}` in new tab

#### Translation Keys:
- `accounts.sendWhatsApp` → "واٹس ایپ بجیں" (Urdu) / "Send on WhatsApp" (English)
- `accounts.noWhatsAppNumber` → "واٹس ایپ نمبر نہیں" (Urdu) / "No WhatsApp number" (English)

#### WhatsApp Message Format (Teachers):
```
السلام علیکم!
آپ کو استاد کے طور پر رجسٹر کیا گیا ہے۔
لاگ ان کرنے کا طریقہ:
1: ایپ کھولیں
2: اپنے مدرسے کا نام اور 4 ہندسوں کا کوڈ درج کریں
3: "استاد" منتخب کریں
4: یوزر نیم: [username]
5: پاسورڈ: [plainPassword]
6: لاگ ان پر کلک کریں

ڈیجیٹل مکتب ڈائری
```

#### WhatsApp Message Format (Parents):
```
السلام علیکم!
آپ کو والد کے طور پر رجسٹر کیا گیا ہے۔
لاگ ان کرنے کا طریقہ:
1: ایپ کھولیں
2: اپنے مدرسے کا نام اور 4 ہندسوں کا کوڈ درج کریں
3: "والدین" منتخب کریں
4: رول نمبر: [rollNumber]
5: پاسورڈ: [first3+last3 of fatherWhatsapp]
6: لاگ ان پر کلک کریں

ڈیجیٹل مکتب ڈائری
```

#### Copy Button Verification:
- Existing `PasswordPill` component copy functionality verified working - uses `navigator.clipboard.writeText()` with visual feedback (CheckCircle2 icon on success)

### Status: Complete
- Lint: 0 errors (1 pre-existing warning about custom fonts)
- Dev server: Running normally, no compilation errors
