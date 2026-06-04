"use client";

import { useState, useEffect, useCallback } from "react";
import { signIn } from "next-auth/react";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/lib/i18n";
import { Card, CardContent, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Building2,
  UserCheck,
  GraduationCap,
  Users,
  ArrowRight,
  Loader2,
  School,
  KeyRound,
  AtSign,
  Phone,
  ShieldCheck,
  Hash,
  ChevronRight,
  AlertCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Lock,
  Crown,
  BookOpen,
  Sparkles,
} from "lucide-react";

const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

type LoginStep = "institution" | "role" | "individual" | "admin" | "mumtahin";
type SelectedRole = "NAZIM" | "USTAD" | "PARENT" | "";

interface TeacherOption {
  id: string;
  name: string;
  username: string;
}

export default function LoginPage() {
  const { toast } = useToast();
  const { t, dir, isUrdu } = useTranslation();

  // Login steps
  const [step, setStep] = useState<LoginStep>("institution");
  const [selectedRole, setSelectedRole] = useState<SelectedRole>("");
  const [animKey, setAnimKey] = useState(0);

  // Institution login
  const [instUsername, setInstUsername] = useState("");
  const [instPassword, setInstPassword] = useState("");
  const [instLoading, setInstLoading] = useState(false);
  const [instError, setInstError] = useState("");
  const [madrasaId, setMadrasaId] = useState("");
  const [madrasaName, setMadrasaName] = useState("");
  const [madrasaIsPremium, setMadrasaIsPremium] = useState(false);

  // Individual login
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // Teacher login - name selection
  const [teachersList, setTeachersList] = useState<TeacherOption[]>([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [teachersLoading, setTeachersLoading] = useState(false);

  // Parent login - roll number
  const [parentRollNumber, setParentRollNumber] = useState("");

  // Admin login
  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState("");

  // Mumtahin (Examiner) login
  const [mumtahinUsername, setMumtahinUsername] = useState("");
  const [mumtahinPassword, setMumtahinPassword] = useState("");
  const [mumtahinLoading, setMumtahinLoading] = useState(false);
  const [mumtahinError, setMumtahinError] = useState("");

  // Show/hide password toggles
  const [showInstPassword, setShowInstPassword] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [showMumtahinPassword, setShowMumtahinPassword] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegMadrasaPassword, setShowRegMadrasaPassword] = useState(false);

  // Registration state
  const [regName, setRegName] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regMadrasaName, setRegMadrasaName] = useState("");
  const [regMadrasaUsername, setRegMadrasaUsername] = useState("");
  const [regMadrasaPassword, setRegMadrasaPassword] = useState("");
  const [regLoading, setRegLoading] = useState(false);
  const [regErrors, setRegErrors] = useState<Record<string, string>>({});
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [regResult, setRegResult] = useState<any>(null);
  const [regTab, setRegTab] = useState("login");

  // Ripple effect state
  const [ripples, setRipples] = useState<Array<{ id: number; x: number; y: number }>>([]);

  const createRipple = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now();
    setRipples((prev) => [...prev, { id, x, y }]);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 600);
  }, []);

  // Helper to animate step transitions
  const animateStep = (newStep: LoginStep) => {
    setAnimKey((k) => k + 1);
    setStep(newStep);
  };

  // Map API error codes to i18n keys
  const translateApiError = (errorCode: string): string => {
    const errorMap: Record<string, string> = {
      INSTITUTION_NOT_FOUND: t("login.institutionNotFound"),
      WRONG_PASSWORD: t("login.wrongPassword"),
      USER_NOT_FOUND: t("login.userNotFound"),
      ACCOUNT_NOT_APPROVED: t("login.accountNotApproved"),
      INSTITUTION_CREDENTIALS_REQUIRED: t("login.institutionCredentialsRequired"),
      VERIFICATION_ERROR: t("login.verifyError"),
      REQUIRED_FIELDS_MISSING: t("login.requiredFieldsMissing"),
      USERNAME_FORMAT_INVALID: t("login.usernameRules"),
      PASSWORD_TOO_SHORT: t("login.passwordMinLength"),
      USERNAME_ALREADY_EXISTS: t("login.usernameAlreadyExists"),
      PHONE_ALREADY_REGISTERED: t("login.phoneAlreadyRegistered"),
      INSTITUTION_FIELDS_MISSING: t("login.institutionFieldsMissing"),
      INSTITUTION_USERNAME_FORMAT_INVALID: t("login.institutionUsernameRules"),
      INSTITUTION_PASSWORD_FORMAT_INVALID: t("login.institutionPasswordDigits"),
      INSTITUTION_USERNAME_ALREADY_EXISTS: t("login.institutionUsernameAlreadyExists"),
      REGISTRATION_ERROR: t("login.registrationProblem"),
    };
    return errorMap[errorCode] || errorCode;
  };

  // Fetch teachers when USTAD role is selected
  useEffect(() => {
    if (selectedRole === "USTAD" && madrasaId && step === "individual") {
      setTeachersLoading(true);
      fetch(`/api/auth/teachers-list?madrasaId=${madrasaId}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.teachers) {
            setTeachersList(data.teachers);
          }
        })
        .catch(() => {
          toast({ title: t("login.teachersListLoadFailed"), variant: "destructive" });
        })
        .finally(() => setTeachersLoading(false));
    }
  }, [selectedRole, madrasaId, step]);

  // ── Show notification if user was force-logged-out due to subscription change ──
  useEffect(() => {
    try {
      const reason = localStorage.getItem("dmd-force-reauth-reason");
      if (reason === "subscription_changed") {
        localStorage.removeItem("dmd-force-reauth-reason");
        toast({
          title: t("subscription.sessionExpired"),
          description: t("subscription.sessionExpiredDesc"),
          variant: "destructive",
          duration: 8000,
        });
      }
    } catch {
      // localStorage may not be available
    }
  }, []);

  // Step 1: Verify institution
  const handleInstitutionLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instUsername.trim() || !instPassword.trim()) {
      setInstError(t("login.enterUsernamePassword"));
      return;
    }

    setInstLoading(true);
    setInstError("");

    try {
      const res = await fetch("/api/auth/verify-institution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          madrasaUsername: instUsername,
          madrasaPassword: instPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setInstError(data.error ? translateApiError(data.error) : t("login.verifyFailed"));
        return;
      }

      setMadrasaId(data.madrasaId);
      setMadrasaName(data.madrasaName);
      setMadrasaIsPremium(data.isPremium || false);
      animateStep("role");
    } catch {
      setInstError(t("login.verifyError"));
    } finally {
      setInstLoading(false);
    }
  };

  // Admin login handler
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUsername.trim() || !adminPassword) {
      setAdminError(t("login.enterUsernamePassword"));
      return;
    }

    setAdminLoading(true);
    setAdminError("");
    try {
      const result = await signIn("credentials", {
        username: adminUsername,
        password: adminPassword,
        redirect: false,
      });

      if (result?.error) {
        setAdminError(t("login.wrongUsernamePassword"));
      } else {
        toast({ title: t("login.adminLoginSuccess"), description: t("app.welcome") });
      }
    } catch {
      setAdminError(t("login.loginProblem"));
    } finally {
      setAdminLoading(false);
    }
  };

  // Mumtahin (Examiner) login handler
  const handleMumtahinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mumtahinUsername.trim() || !mumtahinPassword) {
      setMumtahinError(t("login.enterUsernamePassword"));
      return;
    }

    setMumtahinLoading(true);
    setMumtahinError("");
    try {
      const result = await signIn("credentials", {
        username: mumtahinUsername,
        password: mumtahinPassword,
        redirect: false,
      });

      if (result?.error) {
        setMumtahinError(t("login.accessExpired"));
      } else {
        toast({ title: t("login.mumtahinLoginSuccess"), description: t("app.welcome") });
      }
    } catch {
      setMumtahinError(t("login.loginProblem"));
    } finally {
      setMumtahinLoading(false);
    }
  };

  // Step 3: Individual login
  const handleIndividualLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    // Determine the username based on role
    let username = "";

    if (selectedRole === "NAZIM") {
      if (!loginUsername.trim() || !loginPassword) {
        toast({ title: t("login.enterUsernamePassword"), variant: "destructive" });
        return;
      }
      username = loginUsername;
    } else if (selectedRole === "USTAD") {
      if (!selectedTeacherId || !loginPassword) {
        toast({ title: t("login.selectNameAndPassword"), variant: "destructive" });
        return;
      }
      // Find the teacher's username from the list
      const teacher = teachersList.find((t) => t.id === selectedTeacherId);
      if (!teacher) {
        toast({ title: t("login.teacherNotSelected"), variant: "destructive" });
        return;
      }
      username = teacher.username;
    } else if (selectedRole === "PARENT") {
      if (!parentRollNumber.trim() || !loginPassword) {
        toast({ title: t("login.rollNumberAndPassword"), variant: "destructive" });
        return;
      }
      username = `parent_${parentRollNumber}`;
    }

    setLoginLoading(true);
    try {
      const result = await signIn("credentials", {
        username,
        password: loginPassword,
        redirect: false,
      });

      if (result?.error) {
        toast({
          title: t("login.loginFailed"),
          description: t("login.wrongPassword"),
          variant: "destructive",
        });
      } else {
        toast({ title: t("login.loginSuccess"), description: t("app.welcome") });
      }
    } catch {
      toast({ title: t("login.loginError"), variant: "destructive" });
    } finally {
      setLoginLoading(false);
    }
  };

  // Registration
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!regName.trim()) errors.name = t("login.passwordRequired").replace(t("login.password"), t("common.name"));
    if (!regUsername.trim()) errors.username = t("login.passwordRequired").replace(t("login.password"), t("login.username"));
    else if (!/^[a-zA-Z0-9_]{3,30}$/.test(regUsername))
      errors.username = t("login.usernameRules");
    if (!regPhone.trim()) errors.phone = t("login.phoneRequired");
    else if (regPhone.replace(/[^0-9+]/g, "").length < 10)
      errors.phone = t("login.validPhone");
    if (!regPassword) errors.password = t("login.passwordRequired");
    else if (regPassword.length < 6)
      errors.password = t("login.passwordMinLength");
    if (!regMadrasaName.trim()) errors.madrasaName = t("login.institutionNameRequired");
    if (!regMadrasaUsername.trim()) errors.madrasaUsername = t("login.institutionUsernameRequired");
    else if (!/^[a-zA-Z0-9_]{3,30}$/.test(regMadrasaUsername))
      errors.madrasaUsername = t("login.institutionUsernameRules");
    if (!regMadrasaPassword) errors.madrasaPassword = t("login.institutionPasswordRequired");
    else if (!/^\d{4}$/.test(regMadrasaPassword))
      errors.madrasaPassword = t("login.institutionPasswordDigits");

    setRegErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setRegLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName,
          username: regUsername,
          phone: regPhone,
          password: regPassword,
          role: "NAZIM",
          madrasaName: regMadrasaName,
          madrasaUsername: regMadrasaUsername,
          madrasaPassword: regMadrasaPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        const errorMessage = data.error ? translateApiError(data.error) : t("login.registrationProblem");
        toast({
          title: t("login.registrationFailed"),
          description: errorMessage,
          variant: "destructive",
        });
        return;
      }

      setRegResult(data);
      setRegistrationSuccess(true);
      toast({ title: t("login.registrationSuccess"), description: t("login.accountApproval") });

      // Auto-switch to login tab after 3 seconds
      setTimeout(() => {
        setRegistrationSuccess(false);
        setRegTab("login");
        // Reset registration form fields
        setRegName("");
        setRegUsername("");
        setRegPhone("");
        setRegPassword("");
        setRegMadrasaName("");
        setRegMadrasaUsername("");
        setRegMadrasaPassword("");
        setRegErrors({});
      }, 3000);
    } catch {
      toast({ title: t("login.registrationProblem"), variant: "destructive" });
    } finally {
      setRegLoading(false);
    }
  };

  const goBack = (to: LoginStep) => {
    animateStep(to);
    if (to === "institution") {
      setSelectedRole("");
      setMadrasaId("");
      setMadrasaName("");
      setMadrasaIsPremium(false);
    }
    if (to === "role") {
      setSelectedRole("");
      setSelectedTeacherId("");
      setLoginPassword("");
      setParentRollNumber("");
      setLoginUsername("");
    }
  };

  const roleLabels: Record<string, string> = {
    NAZIM: t("login.roleLabels.NAZIM"),
    USTAD: t("login.roleLabels.USTAD"),
    PARENT: t("login.roleLabels.PARENT"),
  };

  // Determine current step number (for step indicator)
  const getStepNumber = (): number => {
    if (step === "institution" || step === "admin" || step === "mumtahin") return 1;
    if (step === "role") return 2;
    if (step === "individual") return 3;
    return 1;
  };

  // Get role-based accent color
  const getRoleAccent = (role: string) => {
    if (role === "NAZIM") return { h: 160, c: "0.13", l: "0.42" };
    if (role === "USTAD") return { h: 240, c: "0.15", l: "0.55" };
    return { h: 85, c: "0.15", l: "0.60" };
  };

  return (
    <>
      {/* ══════ CSS Animations & Islamic Pattern ══════ */}
      <style>{`
        /* === Animated Gradient Background === */
        @keyframes gradientShift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }

        /* === Card Entrance === */
        @keyframes cardEntrance {
          from { opacity: 0; transform: translateY(20px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        /* === Fade In === */
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        /* === Shimmer === */
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }

        /* === Logo Glow Pulse === */
        @keyframes logoGlow {
          0%, 100% {
            filter: drop-shadow(0 0 6px oklch(0.75 0.15 160 / 0.3));
            transform: scale(1);
          }
          50% {
            filter: drop-shadow(0 0 20px oklch(0.75 0.15 160 / 0.6));
            transform: scale(1.03);
          }
        }

        /* === Floating Geometric Shapes === */
        @keyframes float1 {
          0%, 100% { transform: translateY(0) rotate(0deg); opacity: 0.06; }
          50% { transform: translateY(-30px) rotate(45deg); opacity: 0.12; }
        }
        @keyframes float2 {
          0%, 100% { transform: translateY(0) rotate(0deg); opacity: 0.05; }
          50% { transform: translateY(-25px) rotate(-30deg); opacity: 0.10; }
        }
        @keyframes float3 {
          0%, 100% { transform: translateY(0) rotate(0deg); opacity: 0.04; }
          50% { transform: translateY(-35px) rotate(60deg); opacity: 0.09; }
        }

        /* === Star Twinkle === */
        @keyframes twinkle {
          0%, 100% { opacity: 0.03; transform: scale(1); }
          50% { opacity: 0.12; transform: scale(1.5); }
        }

        /* === Slide In from Right (errors) === */
        @keyframes slideInRight {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes slideInLeft {
          from { opacity: 0; transform: translateX(-20px); }
          to { opacity: 1; transform: translateX(0); }
        }

        /* === Section Entrance === */
        @keyframes sectionEntrance {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }

        /* === Step Line Fill === */
        @keyframes lineFill {
          from { width: 0; }
          to { width: 100%; }
        }

        /* === Ripple Effect === */
        @keyframes ripple {
          0% { transform: scale(0); opacity: 0.35; }
          100% { transform: scale(4); opacity: 0; }
        }

        /* === Spin Slow === */
        @keyframes spinSlow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        /* === Input Micro-bounce === */
        @keyframes inputBounce {
          0% { transform: scale(1); }
          50% { transform: scale(1.01); }
          100% { transform: scale(1); }
        }

        /* === Tab Underline Slide === */
        @keyframes tabUnderline {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }

        .card-animate {
          animation: cardEntrance 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .fade-animate {
          animation: fadeIn 0.35s ease-out forwards;
        }
        .section-animate {
          animation: sectionEntrance 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .logo-glow {
          animation: logoGlow 3s ease-in-out infinite;
        }

        /* Error slide animation */
        .error-slide-rtl {
          animation: slideInRight 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .error-slide-ltr {
          animation: slideInLeft 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        /* Floating shapes */
        .geo-float-1 { animation: float1 8s ease-in-out infinite; }
        .geo-float-2 { animation: float2 10s ease-in-out infinite 1s; }
        .geo-float-3 { animation: float3 12s ease-in-out infinite 2s; }
        .geo-float-4 { animation: float1 9s ease-in-out infinite 3s; }
        .geo-float-5 { animation: float2 11s ease-in-out infinite 4s; }

        /* Stars */
        .star-1 { animation: twinkle 3s ease-in-out infinite; }
        .star-2 { animation: twinkle 4s ease-in-out infinite 0.5s; }
        .star-3 { animation: twinkle 3.5s ease-in-out infinite 1s; }
        .star-4 { animation: twinkle 5s ease-in-out infinite 1.5s; }
        .star-5 { animation: twinkle 4.5s ease-in-out infinite 2s; }
        .star-6 { animation: twinkle 3.8s ease-in-out infinite 2.5s; }
        .star-7 { animation: twinkle 4.2s ease-in-out infinite 3s; }
        .star-8 { animation: twinkle 5.5s ease-in-out infinite 0.8s; }

        /* Islamic pattern */
        .islamic-pattern {
          background-image:
            linear-gradient(30deg, oklch(0.42 0.13 160 / 0.03) 12%, transparent 12.5%, transparent 87%, oklch(0.42 0.13 160 / 0.03) 87.5%, oklch(0.42 0.13 160 / 0.03)),
            linear-gradient(150deg, oklch(0.42 0.13 160 / 0.03) 12%, transparent 12.5%, transparent 87%, oklch(0.42 0.13 160 / 0.03) 87.5%, oklch(0.42 0.13 160 / 0.03)),
            linear-gradient(30deg, oklch(0.42 0.13 160 / 0.03) 12%, transparent 12.5%, transparent 87%, oklch(0.42 0.13 160 / 0.03) 87.5%, oklch(0.42 0.13 160 / 0.03)),
            linear-gradient(150deg, oklch(0.42 0.13 160 / 0.03) 12%, transparent 12.5%, transparent 87%, oklch(0.42 0.13 160 / 0.03) 87.5%, oklch(0.42 0.13 160 / 0.03)),
            linear-gradient(60deg, oklch(0.55 0.15 160 / 0.04) 25%, transparent 25.5%, transparent 75%, oklch(0.55 0.15 160 / 0.04) 75%, oklch(0.55 0.15 160 / 0.04)),
            linear-gradient(60deg, oklch(0.55 0.15 160 / 0.04) 25%, transparent 25.5%, transparent 75%, oklch(0.55 0.15 160 / 0.04) 75%, oklch(0.55 0.15 160 / 0.04));
          background-size: 80px 140px;
          background-position: 0 0, 0 0, 40px 70px, 40px 70px, 0 0, 40px 70px;
        }

        /* Input focus with emerald glow */
        .input-glow {
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .input-glow:focus {
          box-shadow: 0 0 0 3px oklch(0.42 0.13 160 / 0.15), 0 0 20px oklch(0.42 0.13 160 / 0.08);
          border-color: oklch(0.42 0.13 160 / 0.6);
          animation: inputBounce 0.2s ease-out;
        }

        /* Role card with gradient border */
        .role-card-enhanced {
          transition: all 0.35s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
        }
        .role-card-enhanced::before {
          content: '';
          position: absolute;
          inset: 0;
          border-radius: inherit;
          padding: 2px;
          background: linear-gradient(135deg, oklch(0.42 0.13 160 / 0.2), oklch(0.55 0.15 240 / 0.2));
          -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          pointer-events: none;
          transition: opacity 0.3s;
          opacity: 0;
        }
        .role-card-enhanced:hover::before {
          opacity: 1;
        }
        .role-card-enhanced:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 30px oklch(0.42 0.13 160 / 0.12);
        }

        /* Button gradient hover */
        .btn-gradient {
          position: relative;
          overflow: hidden;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .btn-gradient::before {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, oklch(0.48 0.14 155), oklch(0.55 0.15 150));
          opacity: 0;
          transition: opacity 0.3s;
        }
        .btn-gradient:hover:not(:disabled)::before {
          opacity: 1;
        }
        .btn-gradient:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 8px 25px oklch(0.42 0.13 160 / 0.35);
        }
        .btn-gradient:active:not(:disabled) {
          transform: translateY(0);
        }
        .btn-gradient > * {
          position: relative;
          z-index: 1;
        }

        /* Ripple */
        .ripple-container {
          position: absolute;
          inset: 0;
          overflow: hidden;
          border-radius: inherit;
          pointer-events: none;
        }
        .ripple-circle {
          position: absolute;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: oklch(1 0 0 / 0.3);
          animation: ripple 0.6s ease-out forwards;
          transform: translate(-50%, -50%);
        }

        /* Spinner elegant */
        .spinner-elegant {
          animation: shimmer 1.5s infinite;
          background: linear-gradient(90deg, transparent 0%, oklch(0.42 0.13 160 / 0.08) 50%, transparent 100%);
          background-size: 200% 100%;
        }

        /* Floating label */
        .floating-label-group {
          position: relative;
        }
        .floating-label-group input:focus ~ .floating-label,
        .floating-label-group input:not(:placeholder-shown) ~ .floating-label {
          transform: translateY(-50%) scale(0.85);
          top: 0;
          background: oklch(1 0 0);
          padding: 0 6px;
          color: oklch(0.42 0.13 160);
        }

        .dark .floating-label-group input:focus ~ .floating-label,
        .dark .floating-label-group input:not(:placeholder-shown) ~ .floating-label {
          background: oklch(0.18 0.008 160);
          color: oklch(0.58 0.15 160);
        }

        /* Tab animated underline */
        .tab-enhanced {
          position: relative;
          transition: all 0.3s;
        }
        .tab-enhanced[data-state="active"]::after {
          content: '';
          position: absolute;
          bottom: -1px;
          left: 10%;
          right: 10%;
          height: 3px;
          background: linear-gradient(135deg, oklch(0.42 0.13 160), oklch(0.50 0.15 155));
          border-radius: 3px;
          animation: tabUnderline 0.3s ease-out forwards;
        }

        /* Custom scrollbar */
        .custom-scroll::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scroll::-webkit-scrollbar-thumb {
          background: oklch(0.80 0.05 160);
          border-radius: 4px;
        }

        /* Back button hover */
        .back-btn {
          transition: all 0.2s;
        }
        .back-btn:hover {
          color: oklch(0.42 0.13 160) !important;
        }
        .dark .back-btn:hover {
          color: oklch(0.65 0.15 160) !important;
        }

        /* Dashed button hover */
        .dashed-btn {
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .dashed-btn:hover {
          transform: translateY(-1px);
        }

        /* Step indicator CSS custom properties for dark mode */
        :root {
          --step-inactive-bg: oklch(0.93 0.01 160);
          --step-inactive-text: oklch(0.55 0.02 160);
          --step-inactive-label: oklch(0.65 0.02 160);
          --step-connector-bg: oklch(0.90 0.01 160);
        }
        .dark {
          --step-inactive-bg: oklch(0.30 0.02 160);
          --step-inactive-text: oklch(0.55 0.05 160);
          --step-inactive-label: oklch(0.60 0.05 160);
          --step-connector-bg: oklch(0.25 0.02 160);
        }
      `}</style>

      <div
        className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
        dir={dir}
        style={{
          background:
            "linear-gradient(135deg, oklch(0.13 0.04 160) 0%, oklch(0.16 0.05 165) 20%, oklch(0.20 0.07 160) 40%, oklch(0.22 0.08 155) 60%, oklch(0.18 0.06 165) 80%, oklch(0.14 0.04 160) 100%)",
          backgroundSize: "400% 400%",
          animation: "gradientShift 15s ease infinite",
        }}
      >
        {/* Deep background radial layer */}
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse at 25% 15%, oklch(0.32 0.12 160 / 0.30) 0%, transparent 45%), radial-gradient(ellipse at 75% 85%, oklch(0.38 0.14 155 / 0.22) 0%, transparent 45%), radial-gradient(ellipse at 50% 50%, oklch(0.28 0.08 170 / 0.12) 0%, transparent 55%)",
          }}
        />

        {/* Islamic geometric pattern overlay */}
        <div className="fixed inset-0 pointer-events-none islamic-pattern" />

        {/* ═══ Floating Islamic Geometric Shapes ═══ */}
        <div className="fixed inset-0 pointer-events-none">
          {/* Octagon 1 */}
          <div
            className="geo-float-1 absolute"
            style={{
              top: "8%",
              left: "5%",
              width: "60px",
              height: "60px",
              border: "2px solid oklch(0.65 0.15 160 / 0.08)",
              borderRadius: "8px",
              transform: "rotate(22.5deg)",
            }}
          />
          {/* Hexagon 2 */}
          <div
            className="geo-float-2 absolute"
            style={{
              top: "15%",
              right: "8%",
              width: "50px",
              height: "50px",
              border: "2px solid oklch(0.60 0.12 155 / 0.07)",
              clipPath: "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)",
            }}
          />
          {/* Star 3 */}
          <div
            className="geo-float-3 absolute"
            style={{
              bottom: "20%",
              left: "10%",
              width: "40px",
              height: "40px",
              border: "1.5px solid oklch(0.70 0.10 160 / 0.06)",
              clipPath: "polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)",
            }}
          />
          {/* Diamond 4 */}
          <div
            className="geo-float-4 absolute"
            style={{
              bottom: "12%",
              right: "12%",
              width: "45px",
              height: "45px",
              border: "2px solid oklch(0.55 0.14 155 / 0.07)",
              transform: "rotate(45deg)",
              borderRadius: "4px",
            }}
          />
          {/* Circle 5 */}
          <div
            className="geo-float-5 absolute"
            style={{
              top: "55%",
              left: "3%",
              width: "35px",
              height: "35px",
              border: "1.5px solid oklch(0.60 0.12 160 / 0.05)",
              borderRadius: "50%",
            }}
          />
        </div>

        {/* ═══ Subtle Star Particles ═══ */}
        <div className="fixed inset-0 pointer-events-none">
          <div className="star-1 absolute" style={{ top: "5%", left: "15%", width: "3px", height: "3px", borderRadius: "50%", background: "oklch(0.85 0.15 160 / 0.5)" }} />
          <div className="star-2 absolute" style={{ top: "12%", right: "20%", width: "2px", height: "2px", borderRadius: "50%", background: "oklch(0.80 0.12 160 / 0.4)" }} />
          <div className="star-3 absolute" style={{ top: "30%", left: "8%", width: "2px", height: "2px", borderRadius: "50%", background: "oklch(0.85 0.10 155 / 0.45)" }} />
          <div className="star-4 absolute" style={{ top: "45%", right: "5%", width: "3px", height: "3px", borderRadius: "50%", background: "oklch(0.80 0.15 160 / 0.35)" }} />
          <div className="star-5 absolute" style={{ top: "65%", left: "15%", width: "2px", height: "2px", borderRadius: "50%", background: "oklch(0.85 0.12 155 / 0.4)" }} />
          <div className="star-6 absolute" style={{ top: "75%", right: "18%", width: "2px", height: "2px", borderRadius: "50%", background: "oklch(0.80 0.10 160 / 0.35)" }} />
          <div className="star-7 absolute" style={{ top: "88%", left: "25%", width: "3px", height: "3px", borderRadius: "50%", background: "oklch(0.85 0.15 160 / 0.3)" }} />
          <div className="star-8 absolute" style={{ top: "20%", left: "50%", width: "2px", height: "2px", borderRadius: "50%", background: "oklch(0.80 0.12 155 / 0.3)" }} />
        </div>

        <div className="w-full max-w-md relative z-10">
          {/* ══════ HEADER WITH ANIMATED LOGO ══════ */}
          <div className="text-center mb-8 fade-animate">
            {/* App Logo with glow */}
            <div className="flex justify-center mb-4">
              <div className="logo-glow relative">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center"
                  style={{
                    background: "linear-gradient(135deg, oklch(0.42 0.13 160 / 0.15), oklch(0.55 0.15 155 / 0.10))",
                    border: "1.5px solid oklch(0.75 0.12 160 / 0.25)",
                    backdropFilter: "blur(8px)",
                  }}
                >
                  <BookOpen className="w-8 h-8" style={{ color: "oklch(0.80 0.15 160)" }} />
                </div>
                {/* Rotating ring around logo */}
                <div
                  className="absolute inset-[-4px] rounded-2xl"
                  style={{
                    border: "1px dashed oklch(0.60 0.12 160 / 0.2)",
                    animation: "spinSlow 20s linear infinite",
                  }}
                />
              </div>
            </div>

            {/* App Name */}
            <h1
              className="text-xl md:text-2xl font-extrabold text-white tracking-wide"
              dir={dir}
              style={isUrdu ? urdu : undefined}
            >
              {t("app.name")}
            </h1>

            {/* Subtle decorative divider */}
            <div className="flex items-center justify-center gap-3 mt-3">
              <div className="h-px w-12 bg-gradient-to-l from-white/20 to-transparent" />
              <div className="h-px w-8 bg-gradient-to-l from-oklch(0.42 0.13 160 / 0.4) to-transparent" />
              <Sparkles className="w-3 h-3" style={{ color: "oklch(0.75 0.12 85 / 0.5)" }} />
              <div className="h-px w-8 bg-gradient-to-r from-oklch(0.42 0.13 160 / 0.4) to-transparent" />
              <div className="h-px w-12 bg-gradient-to-r from-white/20 to-transparent" />
            </div>
          </div>

          {/* ══════ MAIN CARD ══════ */}
          <Card
            key={animKey}
            className="shadow-2xl border-0 overflow-hidden rounded-2xl card-animate"
            style={{
              boxShadow: "0 25px 60px -12px oklch(0 0 0 / 0.45), 0 0 0 1px oklch(1 0 0 / 0.06), 0 0 40px oklch(0.42 0.13 160 / 0.05)",
              background: "oklch(1 0 0)",
            }}
          >
            {/* Top animated gradient bar */}
            <div
              className="h-1.5 relative overflow-hidden"
              style={{
                background: "linear-gradient(to left, oklch(0.42 0.13 160), oklch(0.50 0.15 155), oklch(0.42 0.13 160))",
              }}
            >
              <div
                className="absolute inset-0"
                style={{
                  background: "linear-gradient(90deg, transparent, oklch(1 0 0 / 0.3), transparent)",
                  backgroundSize: "200% 100%",
                  animation: "shimmer 2s infinite",
                }}
              />
            </div>

            {/* ═══ STEP INDICATOR ═══ */}
            {!registrationSuccess && step !== "admin" && step !== "mumtahin" && (
              <div className="px-6 pt-5 pb-1 section-animate">
                <div className="flex items-center justify-center gap-0">
                  {/* Step 1 */}
                  <div className="flex items-center gap-1.5">
                    <div
                      className="flex items-center justify-center rounded-full transition-all duration-500"
                      style={{
                        width: getStepNumber() >= 1 ? "30px" : "24px",
                        height: getStepNumber() >= 1 ? "30px" : "24px",
                        background: getStepNumber() >= 1
                          ? "linear-gradient(135deg, oklch(0.42 0.13 160), oklch(0.50 0.15 155))"
                          : "var(--step-inactive-bg)",
                        color: getStepNumber() >= 1 ? "white" : "var(--step-inactive-text)",
                        boxShadow: getStepNumber() >= 1 ? "0 3px 12px oklch(0.42 0.13 160 / 0.35)" : "none",
                        transition: "all 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
                      }}
                    >
                      {getStepNumber() > 1 ? (
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <span className="text-xs font-bold" style={isUrdu ? urdu : undefined}>{isUrdu ? "۱" : "1"}</span>
                      )}
                    </div>
                    <span
                      className="text-[10px] font-semibold transition-colors duration-500"
                      style={{
                        ...(isUrdu ? urdu : undefined),
                        color: getStepNumber() >= 1 ? "oklch(0.42 0.13 160)" : "var(--step-inactive-label)",
                      }}
                    >
                      {t("login.step1")}
                    </span>
                  </div>

                  {/* Connector 1→2 */}
                  <div className="mx-1 relative" style={{ width: "40px", height: "3px" }}>
                    <div
                      className="absolute inset-0 rounded-full"
                      style={{ background: "var(--step-connector-bg)" }}
                    />
                    <div
                      className="absolute inset-y-0 rounded-full transition-all duration-700 ease-out"
                      style={{
                        background: "linear-gradient(to left, oklch(0.42 0.13 160), oklch(0.50 0.15 155))",
                        width: getStepNumber() >= 2 ? "100%" : "0%",
                        left: 0,
                      }}
                    />
                  </div>

                  {/* Step 2 */}
                  <div className="flex items-center gap-1.5">
                    <div
                      className="flex items-center justify-center rounded-full transition-all duration-500"
                      style={{
                        width: getStepNumber() >= 2 ? "30px" : "24px",
                        height: getStepNumber() >= 2 ? "30px" : "24px",
                        background: getStepNumber() >= 2
                          ? "linear-gradient(135deg, oklch(0.42 0.13 160), oklch(0.50 0.15 155))"
                          : "var(--step-inactive-bg)",
                        color: getStepNumber() >= 2 ? "white" : "var(--step-inactive-text)",
                        boxShadow: getStepNumber() >= 2 ? "0 3px 12px oklch(0.42 0.13 160 / 0.35)" : "none",
                        transition: "all 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
                      }}
                    >
                      {getStepNumber() > 2 ? (
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <span className="text-xs font-bold" style={isUrdu ? urdu : undefined}>{isUrdu ? "۲" : "2"}</span>
                      )}
                    </div>
                    <span
                      className="text-[10px] font-semibold transition-colors duration-500"
                      style={{
                        ...(isUrdu ? urdu : undefined),
                        color: getStepNumber() >= 2 ? "oklch(0.42 0.13 160)" : "var(--step-inactive-label)",
                      }}
                    >
                      {t("login.step2")}
                    </span>
                  </div>

                  {/* Connector 2→3 */}
                  <div className="mx-1 relative" style={{ width: "40px", height: "3px" }}>
                    <div
                      className="absolute inset-0 rounded-full"
                      style={{ background: "var(--step-connector-bg)" }}
                    />
                    <div
                      className="absolute inset-y-0 rounded-full transition-all duration-700 ease-out"
                      style={{
                        background: "linear-gradient(to left, oklch(0.42 0.13 160), oklch(0.50 0.15 155))",
                        width: getStepNumber() >= 3 ? "100%" : "0%",
                        left: 0,
                      }}
                    />
                  </div>

                  {/* Step 3 */}
                  <div className="flex items-center gap-1.5">
                    <div
                      className="flex items-center justify-center rounded-full transition-all duration-500"
                      style={{
                        width: getStepNumber() >= 3 ? "30px" : "24px",
                        height: getStepNumber() >= 3 ? "30px" : "24px",
                        background: getStepNumber() >= 3
                          ? "linear-gradient(135deg, oklch(0.42 0.13 160), oklch(0.50 0.15 155))"
                          : "var(--step-inactive-bg)",
                        color: getStepNumber() >= 3 ? "white" : "var(--step-inactive-text)",
                        boxShadow: getStepNumber() >= 3 ? "0 3px 12px oklch(0.42 0.13 160 / 0.35)" : "none",
                        transition: "all 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
                      }}
                    >
                      <span className="text-xs font-bold" style={isUrdu ? urdu : undefined}>{isUrdu ? "۳" : "3"}</span>
                    </div>
                    <span
                      className="text-[10px] font-semibold transition-colors duration-500"
                      style={{
                        ...(isUrdu ? urdu : undefined),
                        color: getStepNumber() >= 3 ? "oklch(0.42 0.13 160)" : "var(--step-inactive-label)",
                      }}
                    >
                      {t("login.step3")}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {registrationSuccess ? (
              /* ═══ REGISTRATION SUCCESS ═══ */
              <CardContent className="pt-8 pb-8 text-center space-y-6 section-animate">
                <div className="flex justify-center">
                  <div
                    className="rounded-2xl flex items-center justify-center logo-glow"
                    style={{
                      width: "4.5rem",
                      height: "4.5rem",
                      background: "linear-gradient(135deg, oklch(0.95 0.04 160), oklch(0.92 0.06 160))",
                      border: "2px solid oklch(0.85 0.06 160)",
                    }}
                  >
                    <UserCheck className="w-9 h-9" style={{ color: "oklch(0.42 0.13 160)" }} />
                  </div>
                </div>
                <div className="space-y-2">
                  <h3
                    className="text-lg font-bold"
                    style={isUrdu ? { ...urdu, color: "oklch(0.42 0.13 160)" } : { color: "oklch(0.42 0.13 160)" }}
                  >
                    {t("login.registrationSuccess")}
                  </h3>
                  <div
                    className="rounded-xl p-4"
                    style={{
                      background: "oklch(0.97 0.02 160)",
                      border: "1px solid oklch(0.88 0.06 160)",
                    }}
                  >
                    <div className="text-center space-y-3" dir={dir} style={isUrdu ? urdu : undefined}>
                      <p className="text-base font-medium" style={{ color: "oklch(0.35 0.10 160)" }}>
                        {t("login.accountPending")}
                      </p>
                      <div className="space-y-1.5 text-sm text-muted-foreground">
                        <p>
                          {t("login.nazimUsername")}: <strong dir="ltr" className="inline-block px-2 py-0.5 rounded-md text-xs" style={{ background: "oklch(0.95 0.02 160)" }}>{regResult?.username}</strong>
                        </p>
                        <p>
                          {t("login.institutionUsernameLabel")}: <strong dir="ltr" className="inline-block px-2 py-0.5 rounded-md text-xs" style={{ background: "oklch(0.95 0.02 160)" }}>{regResult?.madrasaUsername}</strong>
                        </p>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {t("login.pleaseContactAdmin")}
                      </p>
                    </div>
                  </div>
                </div>

                <a
                  href="https://wa.me/923394115114"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#25D366] text-white font-medium text-sm hover:bg-[#20BD5A] transition-all shadow-md shadow-[#25D366]/20 hover:shadow-lg hover:shadow-[#25D366]/30 hover:-translate-y-0.5"
                  dir={dir}
                  style={isUrdu ? urdu : undefined}
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                  {t("common.whatsappContact")}
                </a>

                <Button
                  variant="outline"
                  className="w-full rounded-xl hover:bg-oklch(0.97 0.02 160) transition-all"
                  onClick={() => {
                    setRegistrationSuccess(false);
                    setRegName("");
                    setRegUsername("");
                    setRegPhone("");
                    setRegPassword("");
                    setRegMadrasaName("");
                    setRegMadrasaUsername("");
                    setRegMadrasaPassword("");
                    animateStep("institution");
                  }}
                  dir={dir}
                  style={isUrdu ? urdu : undefined}
                >
                  {t("login.goToLoginPage")}
                </Button>
              </CardContent>
            ) : (
              <>
                {/* ═══ STEP 1: INSTITUTION LOGIN ═══ */}
                {step === "institution" && (
                  <Tabs value={regTab} onValueChange={setRegTab} className="w-full">
                    <div className="px-6 pt-3">
                      <TabsList
                        className="w-full h-12 rounded-xl p-1 relative"
                        style={{ background: "oklch(0.96 0.01 160)" }}
                      >
                        <TabsTrigger
                          value="login"
                          className="flex-1 text-sm py-2.5 rounded-lg data-[state=active]:text-white data-[state=active]:shadow-sm transition-all tab-enhanced"
                          style={{
                            ...(isUrdu ? urdu : undefined),
                            color: "oklch(0.35 0.08 160)",
                          }}
                        >
                          {t("login.enterInstitution")}
                        </TabsTrigger>
                        <TabsTrigger
                          value="register"
                          className="flex-1 text-sm py-2.5 rounded-lg data-[state=active]:text-white data-[state=active]:shadow-sm transition-all tab-enhanced"
                          style={{
                            ...(isUrdu ? urdu : undefined),
                            color: "oklch(0.35 0.08 160)",
                          }}
                        >
                          {t("login.newInstitution")}
                        </TabsTrigger>
                      </TabsList>
                    </div>

                    {/* Institution Login Tab */}
                    <TabsContent value="login">
                      <form onSubmit={handleInstitutionLogin}>
                        <CardContent className="space-y-4 pt-4 section-animate">
                          <CardDescription className="text-center text-sm" dir={dir} style={isUrdu ? urdu : undefined}>
                            {t("login.enterInstitutionCredentials")}
                          </CardDescription>

                          {/* Institution badge */}
                          <div
                            className="flex items-center justify-center gap-2 p-2.5 rounded-xl"
                            style={{
                              background: "linear-gradient(135deg, oklch(0.97 0.02 160), oklch(0.95 0.03 155))",
                              border: "1px solid oklch(0.90 0.04 160)",
                            }}
                          >
                            <Building2 className="h-4.5 w-4.5" style={{ color: "oklch(0.42 0.13 160)" }} />
                            <span className="text-sm font-medium" style={isUrdu ? { ...urdu, color: "oklch(0.42 0.13 160)" } : { color: "oklch(0.42 0.13 160)" }}>
                              {t("login.institutionLogin")}
                            </span>
                          </div>

                          {/* Institution Username */}
                          <div className="space-y-1.5">
                            <Label className="text-right block text-sm font-medium" dir={dir} style={isUrdu ? urdu : undefined}>
                              {t("login.institutionUsername")}
                            </Label>
                            <div className="relative">
                              <div
                                className="absolute right-0 top-0 h-full flex items-center justify-center w-11 rounded-r-xl"
                                style={{ background: "oklch(0.97 0.02 160)", borderLeft: "1px solid oklch(0.92 0.02 160)" }}
                              >
                                <AtSign className="h-4 w-4" style={{ color: "oklch(0.42 0.13 160 / 0.6)" }} />
                              </div>
                              <Input
                                type="text"
                                placeholder={t("login.institutionUsername")}
                                value={instUsername}
                                onChange={(e) => {
                                  setInstUsername(e.target.value);
                                  setInstError("");
                                }}
                                className="text-right rounded-xl h-11 pr-12 input-glow"
                                style={isUrdu ? { ...urdu, background: "oklch(0.99 0.001 160)" } : { background: "oklch(0.99 0.001 160)" }}
                                dir="ltr"
                              />
                            </div>
                          </div>

                          {/* Institution Password (4-digit) */}
                          <div className="space-y-1.5">
                            <Label className="text-right block text-sm font-medium" dir={dir} style={isUrdu ? urdu : undefined}>
                              {t("login.institutionPassword")}
                            </Label>
                            <div className="relative">
                              <div
                                className="absolute right-0 top-0 h-full flex items-center justify-center w-11 rounded-r-xl"
                                style={{ background: "oklch(0.97 0.02 160)", borderLeft: "1px solid oklch(0.92 0.02 160)" }}
                              >
                                <KeyRound className="h-4 w-4" style={{ color: "oklch(0.42 0.13 160 / 0.6)" }} />
                              </div>
                              <Input
                                type={showInstPassword ? "text" : "password"}
                                placeholder="••••"
                                maxLength={4}
                                value={instPassword}
                                onChange={(e) => {
                                  setInstPassword(e.target.value.replace(/\D/g, "").slice(0, 4));
                                  setInstError("");
                                }}
                                className="text-center rounded-xl h-11 pr-12 pl-10 tracking-[0.5em] text-lg input-glow"
                                style={isUrdu ? { ...urdu, background: "oklch(0.99 0.001 160)" } : { background: "oklch(0.99 0.001 160)" }}
                                dir="ltr"
                              />
                              <button
                                type="button"
                                onClick={() => setShowInstPassword(!showInstPassword)}
                                className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground/80 hover:text-muted-foreground transition-colors"
                              >
                                {showInstPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                          </div>

                          {/* Error display with slide animation */}
                          {instError && (
                            <div
                              className={`flex items-center gap-2 p-3 rounded-xl ${dir === "rtl" ? "error-slide-rtl" : "error-slide-ltr"}`}
                              style={{
                                background: "oklch(0.97 0.03 25)",
                                border: "1px solid oklch(0.88 0.06 25)",
                              }}
                            >
                              <AlertCircle className="h-4 w-4 shrink-0" style={{ color: "oklch(0.55 0.20 25)" }} />
                              <span className="text-sm text-center flex-1" style={isUrdu ? { ...urdu, color: "oklch(0.45 0.15 25)" } : { color: "oklch(0.45 0.15 25)" }}>
                                {instError}
                              </span>
                            </div>
                          )}

                          {/* Submit Button with gradient hover + ripple */}
                          <Button
                            type="submit"
                            className="w-full h-12 text-base rounded-xl btn-gradient"
                            style={{
                              ...(isUrdu ? urdu : undefined),
                              background: instLoading
                                ? "oklch(0.60 0.10 160)"
                                : "linear-gradient(135deg, oklch(0.42 0.13 160), oklch(0.48 0.14 155))",
                              boxShadow: "0 4px 14px oklch(0.42 0.13 160 / 0.30)",
                            }}
                            disabled={instLoading}
                            onClick={createRipple}
                          >
                            <div className="ripple-container">
                              {ripples.map((r) => (
                                <span key={r.id} className="ripple-circle" style={{ left: r.x, top: r.y }} />
                              ))}
                            </div>
                            {instLoading ? (
                              <span className="flex items-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                {t("login.pleaseWait")}
                              </span>
                            ) : (
                              <span className="flex items-center gap-2">
                                {t("login.proceed")}
                                <ChevronRight className="h-4 w-4 rotate-180" />
                              </span>
                            )}
                          </Button>

                          {/* Divider */}
                          <div className="relative my-1">
                            <div className="absolute inset-0 flex items-center">
                              <span className="w-full" style={{ borderTop: "1px solid oklch(0.92 0.01 160)" }} />
                            </div>
                            <div className="relative flex justify-center text-xs uppercase">
                              <span className="bg-white px-3 text-muted-foreground/80" dir={dir} style={isUrdu ? urdu : undefined}>
                                {t("common.or")}
                              </span>
                            </div>
                          </div>

                          {/* Admin Login Link */}
                          <button
                            type="button"
                            onClick={() => {
                              animateStep("admin");
                              setAdminError("");
                            }}
                            className="dashed-btn w-full p-3 rounded-xl border-2 border-dashed flex items-center justify-center gap-2"
                            style={{
                              ...(isUrdu ? urdu : undefined),
                              borderColor: "oklch(0.75 0.08 160 / 0.3)",
                              color: "oklch(0.42 0.13 160 / 0.8)",
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.borderColor = "oklch(0.42 0.13 160 / 0.5)";
                              e.currentTarget.style.background = "oklch(0.97 0.02 160)";
                              e.currentTarget.style.boxShadow = "0 4px 12px oklch(0.42 0.13 160 / 0.08)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.borderColor = "oklch(0.75 0.08 160 / 0.3)";
                              e.currentTarget.style.background = "transparent";
                              e.currentTarget.style.boxShadow = "none";
                            }}
                          >
                            <ShieldCheck className="h-4 w-4" style={{ color: "oklch(0.42 0.13 160 / 0.7)" }} />
                            <span className="text-sm font-medium">{t("login.adminLogin")}</span>
                          </button>

                          {/* Mumtahin (Examiner) Login Link */}
                          <button
                            type="button"
                            onClick={() => {
                              animateStep("mumtahin");
                              setMumtahinError("");
                            }}
                            className="dashed-btn w-full p-3 rounded-xl border-2 border-dashed flex items-center justify-center gap-2"
                            style={{
                              ...(isUrdu ? urdu : undefined),
                              borderColor: "oklch(0.65 0.08 75 / 0.3)",
                              color: "oklch(0.42 0.10 75 / 0.8)",
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.borderColor = "oklch(0.42 0.10 75 / 0.5)";
                              e.currentTarget.style.background = "oklch(0.97 0.02 75)";
                              e.currentTarget.style.boxShadow = "0 4px 12px oklch(0.42 0.10 75 / 0.08)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.borderColor = "oklch(0.65 0.08 75 / 0.3)";
                              e.currentTarget.style.background = "transparent";
                              e.currentTarget.style.boxShadow = "none";
                            }}
                          >
                            <UserCheck className="h-4 w-4" style={{ color: "oklch(0.42 0.10 75 / 0.7)" }} />
                            <span className="text-sm font-medium">{t("login.mumtahinLogin")}</span>
                          </button>
                        </CardContent>
                      </form>
                    </TabsContent>

                    {/* Registration Tab */}
                    <TabsContent value="register">
                      <form onSubmit={handleRegister}>
                        <CardContent className="space-y-5 pt-4 section-animate">
                          <CardDescription className="text-center text-sm" dir={dir} style={isUrdu ? urdu : undefined}>
                            {t("login.registerTitle")}
                          </CardDescription>

                          {/* ── Institution Section ── */}
                          <div
                            className="p-4 rounded-xl space-y-3 relative"
                            style={{
                              background: "linear-gradient(135deg, oklch(0.98 0.02 160), oklch(0.97 0.025 155))",
                              borderRight: dir === "rtl" ? "4px solid oklch(0.42 0.13 160)" : undefined,
                              borderLeft: dir === "ltr" ? "4px solid oklch(0.42 0.13 160)" : undefined,
                              borderTop: "1px solid oklch(0.92 0.03 160)",
                              borderLeft: dir === "rtl" ? "1px solid oklch(0.92 0.03 160)" : undefined,
                              borderRight: dir === "ltr" ? "1px solid oklch(0.92 0.03 160)" : undefined,
                              borderBottom: "1px solid oklch(0.92 0.03 160)",
                            }}
                          >
                            <p
                              className="text-xs font-bold flex items-center gap-1.5"
                              style={isUrdu ? { ...urdu, color: "oklch(0.42 0.13 160)" } : { color: "oklch(0.42 0.13 160)" }}
                            >
                              <Building2 className="h-3.5 w-3.5" />
                              {t("login.institutionName")}
                            </p>

                            {/* Desktop: 2-col for name + username */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1.5">
                                <Label className="text-right block text-xs" dir={dir} style={isUrdu ? urdu : undefined}>
                                  {t("login.institutionName")} <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                  value={regMadrasaName}
                                  onChange={(e) => {
                                    setRegMadrasaName(e.target.value);
                                    if (regErrors.madrasaName) setRegErrors((p) => ({ ...p, madrasaName: "" }));
                                  }}
                                  className="text-right rounded-xl h-10 text-sm input-glow"
                                  style={isUrdu ? { ...urdu, background: "oklch(1 0 0)" } : { background: "oklch(1 0 0)" }}
                                  placeholder={t("login.institutionName")}
                                />
                                {regErrors.madrasaName && (
                                  <p className="text-xs text-destructive text-right" dir={dir} style={isUrdu ? urdu : undefined}>{regErrors.madrasaName}</p>
                                )}
                              </div>

                              <div className="space-y-1.5">
                                <Label className="text-right block text-xs" dir={dir} style={isUrdu ? urdu : undefined}>
                                  {t("login.institutionUsernameField")} <span className="text-destructive">*</span>
                                </Label>
                                <div className="relative">
                                  <div
                                    className="absolute right-0 top-0 h-full flex items-center justify-center w-9 rounded-r-xl"
                                    style={{ background: "oklch(0.96 0.02 160)", borderLeft: "1px solid oklch(0.92 0.02 160)" }}
                                  >
                                    <AtSign className="h-3.5 w-3.5" style={{ color: "oklch(0.42 0.13 160 / 0.5)" }} />
                                  </div>
                                  <Input
                                    value={regMadrasaUsername}
                                    onChange={(e) => {
                                      setRegMadrasaUsername(e.target.value);
                                      if (regErrors.madrasaUsername) setRegErrors((p) => ({ ...p, madrasaUsername: "" }));
                                    }}
                                    className="text-right rounded-xl h-10 pr-11 text-sm input-glow"
                                    dir="ltr"
                                    style={isUrdu ? { ...urdu, background: "oklch(1 0 0)" } : { background: "oklch(1 0 0)" }}
                                    placeholder={t("login.institutionUsernameRules")}
                                  />
                                </div>
                                {regErrors.madrasaUsername && (
                                  <p className="text-xs text-destructive text-right" dir={dir} style={isUrdu ? urdu : undefined}>{regErrors.madrasaUsername}</p>
                                )}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <Label className="text-right block text-xs" dir={dir} style={isUrdu ? urdu : undefined}>
                                {t("login.institutionPasswordField")} <span className="text-destructive">*</span>
                              </Label>
                              <div className="relative">
                                <div
                                  className="absolute right-0 top-0 h-full flex items-center justify-center w-9 rounded-r-xl"
                                  style={{ background: "oklch(0.96 0.02 160)", borderLeft: "1px solid oklch(0.92 0.02 160)" }}
                                >
                                  <KeyRound className="h-3.5 w-3.5" style={{ color: "oklch(0.42 0.13 160 / 0.5)" }} />
                                </div>
                                <Input
                                  type={showRegMadrasaPassword ? "text" : "password"}
                                  maxLength={4}
                                  value={regMadrasaPassword}
                                  onChange={(e) => {
                                    setRegMadrasaPassword(e.target.value.replace(/\D/g, "").slice(0, 4));
                                    if (regErrors.madrasaPassword) setRegErrors((p) => ({ ...p, madrasaPassword: "" }));
                                  }}
                                  className="text-center rounded-xl h-10 pr-11 pl-9 tracking-[0.3em] text-lg input-glow"
                                  dir="ltr"
                                  placeholder="••••"
                                  style={{ background: "oklch(1 0 0)" }}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowRegMadrasaPassword(!showRegMadrasaPassword)}
                                  className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground/80 hover:text-muted-foreground transition-colors"
                                >
                                  {showRegMadrasaPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                </button>
                              </div>
                              {regErrors.madrasaPassword && (
                                <p className="text-xs text-destructive text-right" dir={dir} style={isUrdu ? urdu : undefined}>{regErrors.madrasaPassword}</p>
                              )}
                              <p className="text-[10px] text-muted-foreground text-right" dir={dir} style={isUrdu ? urdu : undefined}>
                                {t("login.institutionPasswordRequired")}
                              </p>
                            </div>
                          </div>

                          {/* ── Nazim Section ── */}
                          <div
                            className="p-4 rounded-xl space-y-3 relative"
                            style={{
                              background: "linear-gradient(135deg, oklch(0.97 0.02 240), oklch(0.96 0.025 245))",
                              borderRight: dir === "rtl" ? "4px solid oklch(0.55 0.15 240)" : undefined,
                              borderLeft: dir === "ltr" ? "4px solid oklch(0.55 0.15 240)" : undefined,
                              borderTop: "1px solid oklch(0.92 0.03 240)",
                              borderLeft: dir === "rtl" ? "1px solid oklch(0.92 0.03 240)" : undefined,
                              borderRight: dir === "ltr" ? "1px solid oklch(0.92 0.03 240)" : undefined,
                              borderBottom: "1px solid oklch(0.92 0.03 240)",
                            }}
                          >
                            <p
                              className="text-xs font-bold flex items-center gap-1.5"
                              style={isUrdu ? { ...urdu, color: "oklch(0.45 0.15 240)" } : { color: "oklch(0.45 0.15 240)" }}
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              {t("login.nazimLogin")}
                            </p>

                            {/* Desktop: 2-col for name + phone */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1.5">
                                <Label className="text-right block text-xs" dir={dir} style={isUrdu ? urdu : undefined}>
                                  {t("common.name")} <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                  value={regName}
                                  onChange={(e) => {
                                    setRegName(e.target.value);
                                    if (regErrors.name) setRegErrors((p) => ({ ...p, name: "" }));
                                  }}
                                  className="text-right rounded-xl h-10 text-sm input-glow"
                                  style={isUrdu ? { ...urdu, background: "oklch(1 0 0)" } : { background: "oklch(1 0 0)" }}
                                  placeholder={t("login.yourName")}
                                />
                                {regErrors.name && (
                                  <p className="text-xs text-destructive text-right" dir={dir} style={isUrdu ? urdu : undefined}>{regErrors.name}</p>
                                )}
                              </div>

                              <div className="space-y-1.5">
                                <Label className="text-right block text-xs" dir={dir} style={isUrdu ? urdu : undefined}>
                                  {t("common.phone")} <span className="text-destructive">*</span>
                                </Label>
                                <div className="relative">
                                  <div
                                    className="absolute right-0 top-0 h-full flex items-center justify-center w-9 rounded-r-xl"
                                    style={{ background: "oklch(0.95 0.02 240)", borderLeft: "1px solid oklch(0.90 0.03 240)" }}
                                  >
                                    <Phone className="h-3 w-3" style={{ color: "oklch(0.45 0.15 240 / 0.5)" }} />
                                  </div>
                                  <Input
                                    type="tel"
                                    value={regPhone}
                                    onChange={(e) => {
                                      setRegPhone(e.target.value);
                                      if (regErrors.phone) setRegErrors((p) => ({ ...p, phone: "" }));
                                    }}
                                    className="text-right rounded-xl h-10 pr-11 text-sm input-glow"
                                    dir="ltr"
                                    placeholder={t("common.phone")}
                                    style={{ background: "oklch(1 0 0)" }}
                                  />
                                </div>
                                {regErrors.phone && (
                                  <p className="text-xs text-destructive text-right" dir={dir} style={isUrdu ? urdu : undefined}>{regErrors.phone}</p>
                                )}
                              </div>
                            </div>

                            {/* Desktop: 2-col for username + password */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1.5">
                                <Label className="text-right block text-xs" dir={dir} style={isUrdu ? urdu : undefined}>
                                  {t("login.nazimUsername")} <span className="text-destructive">*</span>
                                </Label>
                                <div className="relative">
                                  <div
                                    className="absolute right-0 top-0 h-full flex items-center justify-center w-9 rounded-r-xl"
                                    style={{ background: "oklch(0.95 0.02 240)", borderLeft: "1px solid oklch(0.90 0.03 240)" }}
                                  >
                                    <AtSign className="h-3.5 w-3.5" style={{ color: "oklch(0.45 0.15 240 / 0.5)" }} />
                                  </div>
                                  <Input
                                    value={regUsername}
                                    onChange={(e) => {
                                      setRegUsername(e.target.value);
                                      if (regErrors.username) setRegErrors((p) => ({ ...p, username: "" }));
                                    }}
                                    className="text-right rounded-xl h-10 pr-11 text-sm input-glow"
                                    dir="ltr"
                                    style={isUrdu ? { ...urdu, background: "oklch(1 0 0)" } : { background: "oklch(1 0 0)" }}
                                    placeholder={t("login.username")}
                                  />
                                </div>
                                {regErrors.username && (
                                  <p className="text-xs text-destructive text-right" dir={dir} style={isUrdu ? urdu : undefined}>{regErrors.username}</p>
                                )}
                                <p className="text-[10px] text-muted-foreground text-right" dir={dir} style={isUrdu ? urdu : undefined}>
                                  {t("login.usernameRules")}
                                </p>
                              </div>

                              <div className="space-y-1.5">
                                <Label className="text-right block text-xs" dir={dir} style={isUrdu ? urdu : undefined}>
                                  {t("login.password")} <span className="text-destructive">*</span>
                                </Label>
                                <div className="relative">
                                  <div
                                    className="absolute right-0 top-0 h-full flex items-center justify-center w-9 rounded-r-xl"
                                    style={{ background: "oklch(0.95 0.02 240)", borderLeft: "1px solid oklch(0.90 0.03 240)" }}
                                  >
                                    <KeyRound className="h-3.5 w-3.5" style={{ color: "oklch(0.45 0.15 240 / 0.5)" }} />
                                  </div>
                                  <Input
                                    type={showRegPassword ? "text" : "password"}
                                    value={regPassword}
                                    onChange={(e) => {
                                      setRegPassword(e.target.value);
                                      if (regErrors.password) setRegErrors((p) => ({ ...p, password: "" }));
                                    }}
                                    className="text-right rounded-xl h-10 pr-11 pl-9 text-sm input-glow"
                                    style={isUrdu ? { ...urdu, background: "oklch(1 0 0)" } : { background: "oklch(1 0 0)" }}
                                    placeholder={t("login.passwordMinLength")}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowRegPassword(!showRegPassword)}
                                    className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground/80 hover:text-muted-foreground transition-colors"
                                  >
                                    {showRegPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                  </button>
                                </div>
                                {regErrors.password && (
                                  <p className="text-xs text-destructive text-right" dir={dir} style={isUrdu ? urdu : undefined}>{regErrors.password}</p>
                                )}
                              </div>
                            </div>
                          </div>

                          <Button
                            type="submit"
                            className="w-full h-12 text-base rounded-xl btn-gradient"
                            style={{
                              ...(isUrdu ? urdu : undefined),
                              background: regLoading
                                ? "oklch(0.60 0.10 160)"
                                : "linear-gradient(135deg, oklch(0.42 0.13 160), oklch(0.48 0.14 155))",
                              boxShadow: "0 4px 14px oklch(0.42 0.13 160 / 0.30)",
                            }}
                            disabled={regLoading}
                            onClick={createRipple}
                          >
                            <div className="ripple-container">
                              {ripples.map((r) => (
                                <span key={r.id} className="ripple-circle" style={{ left: r.x, top: r.y }} />
                              ))}
                            </div>
                            {regLoading ? (
                              <span className="flex items-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                {t("login.pleaseWait")}
                              </span>
                            ) : (
                              t("login.registerTitle")
                            )}
                          </Button>
                        </CardContent>
                      </form>
                    </TabsContent>
                  </Tabs>
                )}

                {/* ═══ ADMIN LOGIN ═══ */}
                {step === "admin" && (
                  <form onSubmit={handleAdminLogin}>
                    <CardContent className="space-y-5 pt-6 section-animate">
                      {/* Back button */}
                      <button
                        type="button"
                        onClick={() => animateStep("institution")}
                        className="back-btn flex items-center gap-1 text-sm duration-200 group"
                        style={isUrdu ? { ...urdu, color: "oklch(0.55 0.05 160)" } : { color: "oklch(0.55 0.05 160)" }}
                      >
                        <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                        {t("common.back")}
                      </button>

                      <div className="text-center space-y-2">
                        <div className="flex justify-center mb-3">
                          <div
                            className="flex h-14 w-14 items-center justify-center rounded-2xl logo-glow"
                            style={{
                              background: "linear-gradient(135deg, oklch(0.92 0.04 160), oklch(0.97 0.02 160))",
                              border: "2px solid oklch(0.85 0.06 160)",
                            }}
                          >
                            <ShieldCheck className="h-7 w-7" style={{ color: "oklch(0.42 0.13 160)" }} />
                          </div>
                        </div>
                        <p className="text-base font-bold" style={isUrdu ? { ...urdu, color: "oklch(0.42 0.13 160)" } : { color: "oklch(0.42 0.13 160)" }}>
                          {t("login.adminLogin")}
                        </p>
                        <p className="text-xs text-muted-foreground" dir={dir} style={isUrdu ? urdu : undefined}>
                          {t("login.enterUsernamePassword")}
                        </p>
                      </div>

                      {/* Admin Username */}
                      <div className="space-y-1.5">
                        <Label className="text-right block text-sm font-medium" dir={dir} style={isUrdu ? urdu : undefined}>
                          {t("login.username")}
                        </Label>
                        <div className="relative">
                          <div
                            className="absolute right-0 top-0 h-full flex items-center justify-center w-11 rounded-r-xl"
                            style={{ background: "oklch(0.97 0.02 160)", borderLeft: "1px solid oklch(0.92 0.02 160)" }}
                          >
                            <AtSign className="h-4 w-4" style={{ color: "oklch(0.42 0.13 160 / 0.6)" }} />
                          </div>
                          <Input
                            type="text"
                            placeholder={t("login.adminLogin")}
                            value={adminUsername}
                            onChange={(e) => {
                              setAdminUsername(e.target.value);
                              setAdminError("");
                            }}
                            className="text-right rounded-xl h-11 pr-12 input-glow"
                            dir="ltr"
                            style={isUrdu ? { ...urdu, background: "oklch(0.99 0.001 160)" } : { background: "oklch(0.99 0.001 160)" }}
                          />
                        </div>
                      </div>

                      {/* Admin Password */}
                      <div className="space-y-1.5">
                        <Label className="text-right block text-sm font-medium" dir={dir} style={isUrdu ? urdu : undefined}>
                          {t("login.password")}
                        </Label>
                        <div className="relative">
                          <div
                            className="absolute right-0 top-0 h-full flex items-center justify-center w-11 rounded-r-xl"
                            style={{ background: "oklch(0.97 0.02 160)", borderLeft: "1px solid oklch(0.92 0.02 160)" }}
                          >
                            <KeyRound className="h-4 w-4" style={{ color: "oklch(0.42 0.13 160 / 0.6)" }} />
                          </div>
                          <Input
                            type={showAdminPassword ? "text" : "password"}
                            placeholder={t("login.password")}
                            value={adminPassword}
                            onChange={(e) => {
                              setAdminPassword(e.target.value);
                              setAdminError("");
                            }}
                            className="text-right rounded-xl h-11 pr-12 pl-10 input-glow"
                            style={isUrdu ? { ...urdu, background: "oklch(0.99 0.001 160)" } : { background: "oklch(0.99 0.001 160)" }}
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminPassword(!showAdminPassword)}
                            className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground/80 hover:text-muted-foreground transition-colors"
                          >
                            {showAdminPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Error display with slide animation */}
                      {adminError && (
                        <div
                          className={`flex items-center gap-2 p-3 rounded-xl ${dir === "rtl" ? "error-slide-rtl" : "error-slide-ltr"}`}
                          style={{
                            background: "oklch(0.97 0.03 25)",
                            border: "1px solid oklch(0.88 0.06 25)",
                          }}
                        >
                          <AlertCircle className="h-4 w-4 shrink-0" style={{ color: "oklch(0.55 0.20 25)" }} />
                          <span className="text-sm text-center flex-1" style={isUrdu ? { ...urdu, color: "oklch(0.45 0.15 25)" } : { color: "oklch(0.45 0.15 25)" }}>
                            {adminError}
                          </span>
                        </div>
                      )}

                      <Button
                        type="submit"
                        className="w-full h-12 text-base rounded-xl btn-gradient"
                        style={{
                          ...(isUrdu ? urdu : undefined),
                          background: adminLoading
                            ? "oklch(0.60 0.10 160)"
                            : "linear-gradient(135deg, oklch(0.42 0.13 160), oklch(0.48 0.14 155))",
                          boxShadow: "0 4px 14px oklch(0.42 0.13 160 / 0.30)",
                        }}
                        disabled={adminLoading}
                        onClick={createRipple}
                      >
                        <div className="ripple-container">
                          {ripples.map((r) => (
                            <span key={r.id} className="ripple-circle" style={{ left: r.x, top: r.y }} />
                          ))}
                        </div>
                        {adminLoading ? (
                          <span className="flex items-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {t("login.pleaseWait")}
                          </span>
                        ) : (
                          <span className="flex items-center gap-2">
                            <ShieldCheck className="h-4 w-4" />
                            {t("login.adminLogin")}
                          </span>
                        )}
                      </Button>
                    </CardContent>
                  </form>
                )}

                {/* ═══ MUMTAHIN (EXAMINER) LOGIN ═══ */}
                {step === "mumtahin" && (
                  <form onSubmit={handleMumtahinLogin}>
                    <CardContent className="space-y-5 pt-6 section-animate">
                      {/* Back button */}
                      <button
                        type="button"
                        onClick={() => animateStep("institution")}
                        className="back-btn flex items-center gap-1 text-sm duration-200 group"
                        style={isUrdu ? { ...urdu, color: "oklch(0.55 0.05 160)" } : { color: "oklch(0.55 0.05 160)" }}
                      >
                        <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                        {t("common.back")}
                      </button>

                      <div className="text-center space-y-2">
                        <div className="flex justify-center mb-3">
                          <div
                            className="flex h-14 w-14 items-center justify-center rounded-2xl logo-glow"
                            style={{
                              background: "linear-gradient(135deg, oklch(0.92 0.04 75), oklch(0.97 0.02 75))",
                              border: "2px solid oklch(0.85 0.06 75)",
                            }}
                          >
                            <UserCheck className="h-7 w-7" style={{ color: "oklch(0.42 0.10 75)" }} />
                          </div>
                        </div>
                        <p className="text-base font-bold" style={isUrdu ? { ...urdu, color: "oklch(0.42 0.10 75)" } : { color: "oklch(0.42 0.10 75)" }}>
                          {t("login.mumtahinLogin")}
                        </p>
                        <p className="text-xs text-muted-foreground" dir={dir} style={isUrdu ? urdu : undefined}>
                          {t("login.enterUsernamePassword")}
                        </p>
                      </div>

                      {/* Info box */}
                      <div
                        className="rounded-xl p-3 space-y-1"
                        style={{
                          background: "oklch(0.98 0.02 75)",
                          borderRight: dir === "rtl" ? "3px solid oklch(0.75 0.12 75)" : undefined,
                          borderLeft: dir === "ltr" ? "3px solid oklch(0.75 0.12 75)" : undefined,
                          borderTop: "1px solid oklch(0.92 0.03 75)",
                          borderLeft: dir === "rtl" ? "1px solid oklch(0.92 0.03 75)" : undefined,
                          borderRight: dir === "ltr" ? "1px solid oklch(0.92 0.03 75)" : undefined,
                          borderBottom: "1px solid oklch(0.92 0.03 75)",
                        }}
                      >
                        <p className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-1.5" dir={dir} style={isUrdu ? urdu : undefined}>
                          <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
                          {t("login.accessExpired")}
                        </p>
                      </div>

                      {/* Mumtahin Username */}
                      <div className="space-y-1.5">
                        <Label className="text-right block text-sm font-medium" dir={dir} style={isUrdu ? urdu : undefined}>
                          {t("login.username")}
                        </Label>
                        <div className="relative">
                          <div
                            className="absolute right-0 top-0 h-full flex items-center justify-center w-11 rounded-r-xl"
                            style={{ background: "oklch(0.97 0.02 160)", borderLeft: "1px solid oklch(0.92 0.02 160)" }}
                          >
                            <AtSign className="h-4 w-4" style={{ color: "oklch(0.42 0.13 160 / 0.6)" }} />
                          </div>
                          <Input
                            type="text"
                            placeholder="m_XXXX_XXXX"
                            value={mumtahinUsername}
                            onChange={(e) => {
                              setMumtahinUsername(e.target.value);
                              setMumtahinError("");
                            }}
                            className="text-right rounded-xl h-11 pr-12 input-glow"
                            dir="ltr"
                            style={isUrdu ? { ...urdu, background: "oklch(0.99 0.001 160)" } : { background: "oklch(0.99 0.001 160)" }}
                          />
                        </div>
                      </div>

                      {/* Mumtahin Password */}
                      <div className="space-y-1.5">
                        <Label className="text-right block text-sm font-medium" dir={dir} style={isUrdu ? urdu : undefined}>
                          {t("login.password")}
                        </Label>
                        <div className="relative">
                          <div
                            className="absolute right-0 top-0 h-full flex items-center justify-center w-11 rounded-r-xl"
                            style={{ background: "oklch(0.97 0.02 160)", borderLeft: "1px solid oklch(0.92 0.02 160)" }}
                          >
                            <KeyRound className="h-4 w-4" style={{ color: "oklch(0.42 0.13 160 / 0.6)" }} />
                          </div>
                          <Input
                            type={showMumtahinPassword ? "text" : "password"}
                            placeholder={t("login.password")}
                            value={mumtahinPassword}
                            onChange={(e) => {
                              setMumtahinPassword(e.target.value);
                              setMumtahinError("");
                            }}
                            className="text-right rounded-xl h-11 pr-12 pl-10 input-glow"
                            style={isUrdu ? { ...urdu, background: "oklch(0.99 0.001 160)" } : { background: "oklch(0.99 0.001 160)" }}
                          />
                          <button
                            type="button"
                            onClick={() => setShowMumtahinPassword(!showMumtahinPassword)}
                            className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground/80 hover:text-muted-foreground transition-colors"
                          >
                            {showMumtahinPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Error display with slide animation */}
                      {mumtahinError && (
                        <div
                          className={`flex items-center gap-2 p-3 rounded-xl ${dir === "rtl" ? "error-slide-rtl" : "error-slide-ltr"}`}
                          style={{
                            background: "oklch(0.97 0.03 25)",
                            border: "1px solid oklch(0.88 0.06 25)",
                          }}
                        >
                          <AlertCircle className="h-4 w-4 shrink-0" style={{ color: "oklch(0.55 0.20 25)" }} />
                          <span className="text-sm text-center flex-1" style={isUrdu ? { ...urdu, color: "oklch(0.45 0.15 25)" } : { color: "oklch(0.45 0.15 25)" }}>
                            {mumtahinError}
                          </span>
                        </div>
                      )}

                      <Button
                        type="submit"
                        className="w-full h-12 text-base rounded-xl btn-gradient"
                        style={{
                          ...(isUrdu ? urdu : undefined),
                          background: mumtahinLoading
                            ? "oklch(0.60 0.10 160)"
                            : "linear-gradient(135deg, oklch(0.42 0.13 160), oklch(0.48 0.14 155))",
                          boxShadow: "0 4px 14px oklch(0.42 0.13 160 / 0.30)",
                        }}
                        disabled={mumtahinLoading}
                        onClick={createRipple}
                      >
                        <div className="ripple-container">
                          {ripples.map((r) => (
                            <span key={r.id} className="ripple-circle" style={{ left: r.x, top: r.y }} />
                          ))}
                        </div>
                        {mumtahinLoading ? (
                          <span className="flex items-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {t("login.pleaseWait")}
                          </span>
                        ) : (
                          <span className="flex items-center gap-2">
                            <UserCheck className="h-4 w-4" />
                            {t("login.mumtahinLogin")}
                          </span>
                        )}
                      </Button>
                    </CardContent>
                  </form>
                )}

                {/* ═══ STEP 2: ROLE SELECTION ═══ */}
                {step === "role" && (
                  <CardContent className="pt-5 pb-6 space-y-5 section-animate">
                    {/* Back button */}
                    <button
                      type="button"
                      onClick={() => goBack("institution")}
                      className="back-btn flex items-center gap-1 text-sm duration-200 group"
                      style={isUrdu ? { ...urdu, color: "oklch(0.55 0.05 160)" } : { color: "oklch(0.55 0.05 160)" }}
                    >
                      <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                      {t("common.back")}
                    </button>

                    <div className="text-center space-y-2">
                      <div
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl"
                        style={{
                          background: "oklch(0.97 0.02 160)",
                          border: "1px solid oklch(0.90 0.04 160)",
                        }}
                      >
                        <School className="h-4.5 w-4.5" style={{ color: "oklch(0.42 0.13 160)" }} />
                        <span className="text-sm font-bold" style={isUrdu ? { ...urdu, color: "oklch(0.42 0.13 160)" } : { color: "oklch(0.42 0.13 160)" }}>
                          {madrasaName}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground" dir={dir} style={isUrdu ? urdu : undefined}>
                        {t("login.selectRole")}
                      </p>
                    </div>

                    <div className="space-y-3">
                      {/* ── NAZIM Role Card ── */}
                      <button
                        onClick={() => {
                          setSelectedRole("NAZIM");
                          animateStep("individual");
                        }}
                        className="role-card-enhanced w-full p-4 rounded-xl text-right flex items-center gap-4 group"
                        style={{
                          background: "oklch(0.99 0.01 160)",
                          border: "2px solid oklch(0.88 0.06 160)",
                          borderRight: dir === "rtl" ? "4px solid oklch(0.42 0.13 160)" : undefined,
                          borderLeft: dir === "ltr" ? "4px solid oklch(0.42 0.13 160)" : undefined,
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = "oklch(0.42 0.13 160 / 0.4)";
                          if (dir === "rtl") e.currentTarget.style.borderRightColor = "oklch(0.42 0.13 160)";
                          else e.currentTarget.style.borderLeftColor = "oklch(0.42 0.13 160)";
                          e.currentTarget.style.background = "oklch(0.97 0.02 160)";
                          e.currentTarget.style.boxShadow = "0 12px 30px oklch(0.42 0.13 160 / 0.12)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = "oklch(0.88 0.06 160)";
                          if (dir === "rtl") e.currentTarget.style.borderRightColor = "oklch(0.42 0.13 160)";
                          else e.currentTarget.style.borderLeftColor = "oklch(0.42 0.13 160)";
                          e.currentTarget.style.background = "oklch(0.99 0.01 160)";
                          e.currentTarget.style.boxShadow = "none";
                        }}
                      >
                        <div
                          className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
                          style={{
                            width: "3.25rem",
                            height: "3.25rem",
                            background: "linear-gradient(135deg, oklch(0.42 0.13 160), oklch(0.50 0.15 155))",
                            boxShadow: "0 4px 12px oklch(0.42 0.13 160 / 0.25)",
                          }}
                        >
                          <UserCheck className="h-6 w-6 text-white" />
                        </div>
                        <div className="flex-1">
                          <p className="font-bold text-base" style={isUrdu ? { ...urdu, color: "oklch(0.35 0.10 160)" } : { color: "oklch(0.35 0.10 160)" }}>{t("login.roleLabels.NAZIM")}</p>
                          <p className="text-xs text-muted-foreground mt-0.5" dir={dir} style={isUrdu ? urdu : undefined}>{t("login.nazimLogin")}</p>
                        </div>
                        <ChevronRight className="h-5 w-5 transition-transform duration-200 group-hover:-translate-x-1" style={{ color: "oklch(0.42 0.13 160 / 0.4)" }} />
                      </button>

                      {/* ── USTAD Role Card ── */}
                      <button
                        onClick={() => {
                          setSelectedRole("USTAD");
                          animateStep("individual");
                        }}
                        className="role-card-enhanced w-full p-4 rounded-xl text-right flex items-center gap-4 group"
                        style={{
                          background: "oklch(0.99 0.01 240)",
                          border: "2px solid oklch(0.88 0.06 240)",
                          borderRight: dir === "rtl" ? "4px solid oklch(0.55 0.15 240)" : undefined,
                          borderLeft: dir === "ltr" ? "4px solid oklch(0.55 0.15 240)" : undefined,
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = "oklch(0.55 0.15 240 / 0.4)";
                          if (dir === "rtl") e.currentTarget.style.borderRightColor = "oklch(0.55 0.15 240)";
                          else e.currentTarget.style.borderLeftColor = "oklch(0.55 0.15 240)";
                          e.currentTarget.style.background = "oklch(0.97 0.02 240)";
                          e.currentTarget.style.boxShadow = "0 12px 30px oklch(0.55 0.15 240 / 0.12)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = "oklch(0.88 0.06 240)";
                          if (dir === "rtl") e.currentTarget.style.borderRightColor = "oklch(0.55 0.15 240)";
                          else e.currentTarget.style.borderLeftColor = "oklch(0.55 0.15 240)";
                          e.currentTarget.style.background = "oklch(0.99 0.01 240)";
                          e.currentTarget.style.boxShadow = "none";
                        }}
                      >
                        <div
                          className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
                          style={{
                            width: "3.25rem",
                            height: "3.25rem",
                            background: "linear-gradient(135deg, oklch(0.55 0.15 240), oklch(0.48 0.14 245))",
                            boxShadow: "0 4px 12px oklch(0.55 0.15 240 / 0.25)",
                          }}
                        >
                          <GraduationCap className="h-6 w-6 text-white" />
                        </div>
                        <div className="flex-1">
                          <p className="font-bold text-base" style={isUrdu ? { ...urdu, color: "oklch(0.40 0.12 240)" } : { color: "oklch(0.40 0.12 240)" }}>{t("login.roleLabels.USTAD")}</p>
                          <p className="text-xs text-muted-foreground mt-0.5" dir={dir} style={isUrdu ? urdu : undefined}>{t("login.selectNameAndPassword")}</p>
                        </div>
                        <ChevronRight className="h-5 w-5 transition-transform duration-200 group-hover:-translate-x-1" style={{ color: "oklch(0.55 0.15 240 / 0.4)" }} />
                      </button>

                      {/* ── PARENT Role Card ── */}
                      {madrasaIsPremium ? (
                        <button
                          onClick={() => {
                            setSelectedRole("PARENT");
                            animateStep("individual");
                          }}
                          className="role-card-enhanced w-full p-4 rounded-xl text-right flex items-center gap-4 group"
                          style={{
                            background: "oklch(0.99 0.01 85)",
                            border: "2px solid oklch(0.88 0.06 85)",
                            borderRight: dir === "rtl" ? "4px solid oklch(0.70 0.15 85)" : undefined,
                            borderLeft: dir === "ltr" ? "4px solid oklch(0.70 0.15 85)" : undefined,
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = "oklch(0.70 0.15 85 / 0.4)";
                            if (dir === "rtl") e.currentTarget.style.borderRightColor = "oklch(0.70 0.15 85)";
                            else e.currentTarget.style.borderLeftColor = "oklch(0.70 0.15 85)";
                            e.currentTarget.style.background = "oklch(0.97 0.02 85)";
                            e.currentTarget.style.boxShadow = "0 12px 30px oklch(0.70 0.15 85 / 0.12)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = "oklch(0.88 0.06 85)";
                            if (dir === "rtl") e.currentTarget.style.borderRightColor = "oklch(0.70 0.15 85)";
                            else e.currentTarget.style.borderLeftColor = "oklch(0.70 0.15 85)";
                            e.currentTarget.style.background = "oklch(0.99 0.01 85)";
                            e.currentTarget.style.boxShadow = "none";
                          }}
                        >
                          <div
                            className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
                            style={{
                              width: "3.25rem",
                              height: "3.25rem",
                              background: "linear-gradient(135deg, oklch(0.70 0.15 85), oklch(0.65 0.14 80))",
                              boxShadow: "0 4px 12px oklch(0.70 0.15 85 / 0.25)",
                            }}
                          >
                            <Users className="h-6 w-6 text-white" />
                          </div>
                          <div className="flex-1">
                            <p className="font-bold text-base" style={isUrdu ? { ...urdu, color: "oklch(0.55 0.12 85)" } : { color: "oklch(0.55 0.12 85)" }}>{t("login.roleLabels.PARENT")}</p>
                            <p className="text-xs text-muted-foreground mt-0.5" dir={dir} style={isUrdu ? urdu : undefined}>{t("login.parentLogin")}</p>
                          </div>
                          <ChevronRight className="h-5 w-5 transition-transform duration-200 group-hover:-translate-x-1" style={{ color: "oklch(0.70 0.15 85 / 0.4)" }} />
                        </button>
                      ) : (
                        <div
                          className="w-full p-4 rounded-xl text-right flex items-center gap-4 opacity-60 cursor-not-allowed"
                          style={{
                            background: "oklch(0.97 0.01 85 / 0.5)",
                            border: "2px solid oklch(0.88 0.04 85)",
                            borderRight: dir === "rtl" ? "4px solid oklch(0.80 0.05 85)" : undefined,
                            borderLeft: dir === "ltr" ? "4px solid oklch(0.80 0.05 85)" : undefined,
                          }}
                        >
                          <div
                            className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl"
                            style={{
                              width: "3.25rem",
                              height: "3.25rem",
                              background: "oklch(0.85 0.04 85)",
                            }}
                          >
                            <Lock className="h-6 w-6 text-white/70" />
                          </div>
                          <div className="flex-1">
                            <p className="font-bold text-base" style={isUrdu ? { ...urdu, color: "oklch(0.55 0.08 85)" } : { color: "oklch(0.55 0.08 85)" }}>{t("login.roleLabels.PARENT")}</p>
                            <div className="flex items-center gap-1.5 mt-1">
                              <Crown className="h-3 w-3" style={{ color: "oklch(0.70 0.12 85 / 0.6)" }} />
                              <p className="text-[11px] font-medium" dir={dir} style={isUrdu ? { ...urdu, color: "oklch(0.60 0.10 85)" } : { color: "oklch(0.60 0.10 85)" }}>{t("login.parentPremiumOnly")}</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                )}

                {/* ═══ STEP 3: INDIVIDUAL LOGIN ═══ */}
                {step === "individual" && (
                  <form onSubmit={handleIndividualLogin}>
                    <CardContent className="space-y-4 pt-5 section-animate">
                      {/* Back button */}
                      <button
                        type="button"
                        onClick={() => goBack("role")}
                        className="back-btn flex items-center gap-1 text-sm duration-200 group"
                        style={isUrdu ? { ...urdu, color: "oklch(0.55 0.05 160)" } : { color: "oklch(0.55 0.05 160)" }}
                      >
                        <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                        {t("common.back")}
                      </button>

                      {/* Role badge + madrasa name */}
                      <div className="text-center space-y-2">
                        <div
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm"
                          style={{
                            ...(isUrdu ? urdu : undefined),
                            color: selectedRole === "NAZIM"
                              ? "oklch(0.42 0.13 160)"
                              : selectedRole === "USTAD"
                              ? "oklch(0.55 0.15 240)"
                              : "oklch(0.60 0.14 85)",
                            background: selectedRole === "NAZIM"
                              ? "oklch(0.97 0.02 160)"
                              : selectedRole === "USTAD"
                              ? "oklch(0.97 0.02 240)"
                              : "oklch(0.97 0.02 85)",
                            border: selectedRole === "NAZIM"
                              ? "1px solid oklch(0.88 0.06 160)"
                              : selectedRole === "USTAD"
                              ? "1px solid oklch(0.88 0.06 240)"
                              : "1px solid oklch(0.88 0.06 85)",
                          }}
                        >
                          {selectedRole === "NAZIM" && <UserCheck className="h-4 w-4" />}
                          {selectedRole === "USTAD" && <GraduationCap className="h-4 w-4" />}
                          {selectedRole === "PARENT" && <Users className="h-4 w-4" />}
                          {roleLabels[selectedRole]}
                        </div>
                        <p className="text-xs text-muted-foreground" dir={dir} style={isUrdu ? urdu : undefined}>
                          {madrasaName}
                        </p>
                      </div>

                      {/* ── NAZIM: Username + Password ── */}
                      {selectedRole === "NAZIM" && (
                        <>
                          <div
                            className="p-2.5 rounded-xl"
                            style={{
                              background: "oklch(0.97 0.02 160)",
                              border: "1px solid oklch(0.92 0.03 160)",
                            }}
                          >
                            <p className="text-xs text-center" style={isUrdu ? { ...urdu, color: "oklch(0.42 0.13 160 / 0.7)" } : { color: "oklch(0.42 0.13 160 / 0.7)" }}>
                              {t("login.enterUsernamePassword")}
                            </p>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-right block text-sm font-medium" dir={dir} style={isUrdu ? urdu : undefined}>
                              {t("login.username")}
                            </Label>
                            <div className="relative">
                              <div
                                className="absolute right-0 top-0 h-full flex items-center justify-center w-11 rounded-r-xl"
                                style={{ background: "oklch(0.97 0.02 160)", borderLeft: "1px solid oklch(0.92 0.02 160)" }}
                              >
                                <AtSign className="h-4 w-4" style={{ color: "oklch(0.42 0.13 160 / 0.6)" }} />
                              </div>
                              <Input
                                type="text"
                                placeholder={t("login.nazimUsername")}
                                value={loginUsername}
                                onChange={(e) => setLoginUsername(e.target.value)}
                                className="text-right rounded-xl h-11 pr-12 input-glow"
                                dir="ltr"
                                style={isUrdu ? { ...urdu, background: "oklch(0.99 0.001 160)" } : { background: "oklch(0.99 0.001 160)" }}
                              />
                            </div>
                          </div>
                        </>
                      )}

                      {/* ── USTAD: Name Selection + Password ── */}
                      {selectedRole === "USTAD" && (
                        <>
                          <div
                            className="p-2.5 rounded-xl"
                            style={{
                              background: "oklch(0.97 0.02 240)",
                              border: "1px solid oklch(0.92 0.03 240)",
                            }}
                          >
                            <p className="text-xs text-center" style={isUrdu ? { ...urdu, color: "oklch(0.45 0.12 240)" } : { color: "oklch(0.45 0.12 240)" }}>
                              {t("login.selectNameAndPassword")}
                            </p>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-right block text-sm font-medium" dir={dir} style={isUrdu ? urdu : undefined}>
                              {t("login.selectTeacher")}
                            </Label>
                            {teachersLoading ? (
                              <div
                                className="h-11 flex items-center justify-center rounded-xl spinner-elegant"
                                style={{ border: "1px solid oklch(0.90 0.03 240)" }}
                              >
                                <Loader2 className="h-4 w-4 animate-spin" style={{ color: "oklch(0.55 0.15 240)" }} />
                                <span className="text-xs text-muted-foreground mr-2" dir={dir} style={isUrdu ? urdu : undefined}>{t("common.loading")}</span>
                              </div>
                            ) : teachersList.length === 0 ? (
                              <div
                                className="h-11 flex items-center justify-center rounded-xl border-dashed"
                                style={{ border: "1px solid oklch(0.88 0.03 240)", background: "oklch(0.99 0.01 240)" }}
                              >
                                <span className="text-xs text-muted-foreground" dir={dir} style={isUrdu ? urdu : undefined}>{t("common.noData")}</span>
                              </div>
                            ) : (
                              <Select
                                value={selectedTeacherId}
                                onValueChange={setSelectedTeacherId}
                              >
                                <SelectTrigger
                                  className="rounded-xl h-11 input-glow"
                                  dir="rtl"
                                  style={{ background: "oklch(0.99 0.001 240)" }}
                                >
                                  <SelectValue placeholder={t("login.selectTeacher")} />
                                </SelectTrigger>
                                <SelectContent>
                                  {teachersList.map((teacher) => (
                                    <SelectItem key={teacher.id} value={teacher.id}>
                                      {teacher.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                          </div>
                        </>
                      )}

                      {/* ── PARENT: Roll Number + Password ── */}
                      {selectedRole === "PARENT" && (
                        <>
                          <div
                            className="p-2.5 rounded-xl"
                            style={{
                              background: "oklch(0.97 0.02 85)",
                              border: "1px solid oklch(0.92 0.03 85)",
                            }}
                          >
                            <p className="text-xs text-center" style={isUrdu ? { ...urdu, color: "oklch(0.50 0.12 85)" } : { color: "oklch(0.50 0.12 85)" }}>
                              {t("login.parentLoginHint")}
                            </p>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-right block text-sm font-medium" dir={dir} style={isUrdu ? urdu : undefined}>
                              {t("login.rollNumberAndPassword").split(" ")[0]}
                            </Label>
                            <div className="relative">
                              <div
                                className="absolute right-0 top-0 h-full flex items-center justify-center w-11 rounded-r-xl"
                                style={{ background: "oklch(0.97 0.02 85)", borderLeft: "1px solid oklch(0.92 0.02 85)" }}
                              >
                                <Hash className="h-4 w-4" style={{ color: "oklch(0.60 0.14 85 / 0.6)" }} />
                              </div>
                              <Input
                                type="text"
                                placeholder={t("login.rollNumberPlaceholder")}
                                value={parentRollNumber}
                                onChange={(e) => {
                                  // Allow DDYY + 1 letter + 2 digits format (e.g., 1525A01)
                                  const val = e.target.value.toUpperCase();
                                  const filtered = val.replace(/[^A-Z0-9]/g, "");
                                  // First 4 digits, then 1 letter, then up to 2 digits
                                  const parts = filtered.match(/^(\d{0,4})([A-Z]?)(\d{0,2})/);
                                  if (parts) {
                                    setParentRollNumber(parts[1] + parts[2] + parts[3]);
                                  }
                                }}
                                maxLength={7}
                                className="text-right rounded-xl h-11 pr-12 input-glow"
                                dir="ltr"
                                style={isUrdu ? { ...urdu, background: "oklch(0.99 0.001 85)" } : { background: "oklch(0.99 0.001 85)" }}
                              />
                            </div>
                          </div>
                        </>
                      )}

                      {/* Password - Common for all roles */}
                      <div className="space-y-1.5">
                        <Label className="text-right block text-sm font-medium" dir={dir} style={isUrdu ? urdu : undefined}>
                          {t("login.password")}
                        </Label>
                        <div className="relative">
                          <div
                            className="absolute right-0 top-0 h-full flex items-center justify-center w-11 rounded-r-xl"
                            style={{
                              background: selectedRole === "NAZIM"
                                ? "oklch(0.97 0.02 160)"
                                : selectedRole === "USTAD"
                                ? "oklch(0.97 0.02 240)"
                                : "oklch(0.97 0.02 85)",
                              borderLeft: "1px solid oklch(0.92 0.02 160)",
                            }}
                          >
                            <KeyRound className="h-4 w-4" style={{ color: "oklch(0.42 0.13 160 / 0.6)" }} />
                          </div>
                          <Input
                            type={showLoginPassword ? "text" : "password"}
                            placeholder={t("login.password")}
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            className="text-right rounded-xl h-11 pr-12 pl-10 input-glow"
                            dir={dir}
                            style={isUrdu ? urdu : undefined}
                          />
                          <button
                            type="button"
                            onClick={() => setShowLoginPassword(!showLoginPassword)}
                            className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground/80 hover:text-muted-foreground transition-colors"
                          >
                            {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      <Button
                        type="submit"
                        className="w-full h-12 text-base rounded-xl btn-gradient"
                        style={{
                          ...(isUrdu ? urdu : undefined),
                          background: loginLoading
                            ? "oklch(0.60 0.10 160)"
                            : "linear-gradient(135deg, oklch(0.42 0.13 160), oklch(0.48 0.14 155))",
                          boxShadow: "0 4px 14px oklch(0.42 0.13 160 / 0.30)",
                        }}
                        disabled={loginLoading}
                        onClick={createRipple}
                      >
                        <div className="ripple-container">
                          {ripples.map((r) => (
                            <span key={r.id} className="ripple-circle" style={{ left: r.x, top: r.y }} />
                          ))}
                        </div>
                        {loginLoading ? (
                          <span className="flex items-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {t("login.pleaseWait")}
                          </span>
                        ) : (
                          t("login.step3")
                        )}
                      </Button>
                    </CardContent>
                  </form>
                )}
              </>
            )}
          </Card>

          {/* Footer */}
          <div className="text-center mt-6 opacity-60">
            <p className="text-xs text-white/50" dir={dir} style={isUrdu ? urdu : undefined}>
              {t("common.designerCredit")}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
