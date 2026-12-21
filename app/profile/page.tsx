"use client"

import React, { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { QRCodeSVG } from "qrcode.react"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { useAuth } from "@/contexts/AuthContext"
import { apiRequest, getDynamicBaseUrl } from "@/lib/api"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Briefcase,
  Camera,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Save,
  Shield,
  Trash2,
  Upload,
  User,
} from "lucide-react"
import { toast } from "react-hot-toast"

type ProfileDoc = {
  id: string
  label: string
  category: string
  fileName: string
  mimeType?: string
  size?: number
  url: string
  uploadedAt: string
}

type ExtendedDetails = {
  phone?: string
  alternatePhone?: string
  designation?: string
  bio?: string
  dateOfBirth?: string
  gender?: string
  address?: string
  city?: string
  country?: string
  employeeId?: string
  joiningDate?: string
  emergencyContactName?: string
  emergencyContactPhone?: string
  coverImage?: string
  signatureImage?: string
  socialHandles?: {
    linkedin?: string
    facebook?: string
    twitter?: string
    github?: string
    instagram?: string
    website?: string
  }
}

export default function MyProfilePage() {
  const { user, setUser, refreshUser } = useAuth()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [details, setDetails] = useState<ExtendedDetails>({ socialHandles: {} })
  const [documents, setDocuments] = useState<ProfileDoc[]>([])

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [signatureFile, setSignatureFile] = useState<File | null>(null)
  const [signaturePreview, setSignaturePreview] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)

  // Document upload state
  const [docLabel, setDocLabel] = useState("")
  const [docCategory, setDocCategory] = useState("Citizenship / National ID")
  const [docFile, setDocFile] = useState<File | null>(null)
  const [uploadingDoc, setUploadingDoc] = useState(false)

  // Password state
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [savingPassword, setSavingPassword] = useState(false)

  // 2FA state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false)
  const [twoFactorSetupData, setTwoFactorSetupData] = useState<{ secret: string; otpauthUrl: string } | null>(null)
  const [twoFactorCode, setTwoFactorCode] = useState("")
  const [disableTwoFactorInput, setDisableTwoFactorInput] = useState("")
  const [busy2fa, setBusy2fa] = useState(false)

  const buildAssetUrl = (assetPath?: string | null) => {
    if (!assetPath) return ""
    if (assetPath.startsWith("http") || assetPath.startsWith("blob:")) return assetPath
    const base = getDynamicBaseUrl().replace(/\/+$/, "")
    const pathPart = assetPath.replace(/^\/+/, "")
    return `${base}/${pathPart}`
  }

  const loadExtendedProfile = useCallback(async () => {
    try {
      const res = await apiRequest<{ success: boolean; details?: ExtendedDetails; documents?: ProfileDoc[] }>(
        "/auth/profile/details",
        { suppressToast: true }
      )
      if (res?.success) {
        setDetails({ socialHandles: {}, ...(res.details || {}) })
        setDocuments(Array.isArray(res.documents) ? res.documents : [])
      }
      const status2fa = await apiRequest<{ success: boolean; enabled: boolean }>("/auth/2fa/status", { suppressToast: true }).catch(() => null)
      if (status2fa?.success) setTwoFactorEnabled(Boolean(status2fa.enabled))
    } catch {
      // Ignore initial load failures
    }
  }, [])

  useEffect(() => {
    if (user) {
      setName(user.name || "")
      setEmail(user.email || "")
      void loadExtendedProfile()
    }
  }, [user, loadExtendedProfile])

  const updateDetail = (field: keyof ExtendedDetails, value: any) => {
    setDetails((prev) => ({ ...prev, [field]: value }))
  }

  const updateSocial = (key: keyof NonNullable<ExtendedDetails["socialHandles"]>, value: string) => {
    setDetails((prev) => ({
      ...prev,
      socialHandles: { ...(prev.socialHandles || {}), [key]: value },
    }))
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast.error("Name is required")
      return
    }
    setSavingProfile(true)
    try {
      const formData = new FormData()
      formData.append("name", name.trim())
      if (email.trim()) formData.append("email", email.trim())
      formData.append("details", JSON.stringify(details))
      if (selectedFile) formData.append("profilePicture", selectedFile)
      if (coverFile) formData.append("coverImage", coverFile)
      if (signatureFile) formData.append("signatureImage", signatureFile)

      const res = await apiRequest<any>("/auth/profile", {
        method: "PUT",
        body: formData,
      })
      if (res?.user) setUser(res.user)
      else await refreshUser()
      if (res?.details) setDetails({ socialHandles: {}, ...res.details })
      setSelectedFile(null)
      setCoverFile(null)
      setSignatureFile(null)
      toast.success("Profile updated successfully")
    } catch (err: any) {
      toast.error(err?.message || "Failed to update profile")
    } finally {
      setSavingProfile(false)
    }
  }

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!docFile) {
      toast.error("Please select a document or image file")
      return
    }
    setUploadingDoc(true)
    try {
      const formData = new FormData()
      formData.append("file", docFile)
      formData.append("label", docLabel.trim() || docFile.name)
      formData.append("category", docCategory)
      const res = await apiRequest<{ success: boolean; documents?: ProfileDoc[] }>("/auth/profile/documents", {
        method: "POST",
        body: formData,
      })
      if (res?.documents) setDocuments(res.documents)
      setDocLabel("")
      setDocFile(null)
      toast.success("Document uploaded")
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload document")
    } finally {
      setUploadingDoc(false)
    }
  }

  const handleDeleteDocument = async (docId: string) => {
    try {
      const res = await apiRequest<{ success: boolean; documents?: ProfileDoc[] }>(
        `/auth/profile/documents/${encodeURIComponent(docId)}`,
        { method: "DELETE" }
      )
      if (res?.documents) setDocuments(res.documents)
      toast.success("Document removed")
    } catch (err: any) {
      toast.error(err?.message || "Failed to remove document")
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error("All password fields are required")
      return
    }
    if (newPassword.length < 6) {
      toast.error("New password must be at least 6 characters")
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match")
      return
    }
    setSavingPassword(true)
    try {
      await apiRequest("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      toast.success("Password updated successfully")
    } catch (err: any) {
      toast.error(err?.message || "Failed to change password")
    } finally {
      setSavingPassword(false)
    }
  }

  const handleStart2faSetup = async () => {
    setBusy2fa(true)
    try {
      const res = await apiRequest<{ success: boolean; secret: string; otpauthUrl: string }>("/auth/2fa/setup", { method: "POST" })
      if (res?.secret && res?.otpauthUrl) {
        setTwoFactorSetupData({ secret: res.secret, otpauthUrl: res.otpauthUrl })
        setTwoFactorCode("")
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to start 2FA setup")
    } finally {
      setBusy2fa(false)
    }
  }

  const handleEnable2fa = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy2fa(true)
    try {
      await apiRequest("/auth/2fa/enable", {
        method: "POST",
        body: JSON.stringify({ code: twoFactorCode }),
      })
      setTwoFactorEnabled(true)
      setTwoFactorSetupData(null)
      setTwoFactorCode("")
      toast.success("Two-factor authentication enabled")
    } catch (err: any) {
      toast.error(err?.message || "Invalid 6-digit code")
    } finally {
      setBusy2fa(false)
    }
  }

  const handleDisable2fa = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy2fa(true)
    try {
      const is6Digit = /^\d{6}$/.test(disableTwoFactorInput.trim())
      await apiRequest("/auth/2fa/disable", {
        method: "POST",
        body: JSON.stringify(is6Digit ? { code: disableTwoFactorInput.trim() } : { password: disableTwoFactorInput }),
      })
      setTwoFactorEnabled(false)
      setDisableTwoFactorInput("")
      toast.success("Two-factor authentication disabled")
    } catch (err: any) {
      toast.error(err?.message || "Failed to disable 2FA")
    } finally {
      setBusy2fa(false)
    }
  }

  const roleName = typeof user?.role === "string" ? user.role : user?.role?.name || "User"
  const branchName = user?.branch?.name || "All / Head Office"
  const departmentName = (user as any)?.department?.name || "—"
  const coverSrc = coverPreview || buildAssetUrl(details.coverImage)
  const avatarSrc = previewUrl || buildAssetUrl(user?.profilePicture) || "/placeholder.svg"
  const signatureSrc = signaturePreview || buildAssetUrl(details.signatureImage)

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Profile Header Banner */}
        <Card className="overflow-hidden">
          <div className="relative h-36 sm:h-44 bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-600">
            {coverSrc && (
              <img src={coverSrc} alt="Cover" className="h-full w-full object-cover" />
            )}
            <label className="absolute right-4 bottom-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-black/55 px-3 py-1.5 text-xs font-medium text-white backdrop-blur hover:bg-black/75">
              <ImageIcon className="h-3.5 w-3.5" />
              Change Cover
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  setCoverFile(f)
                  setCoverPreview(URL.createObjectURL(f))
                }}
              />
            </label>
          </div>

          <CardContent className="pt-0 pb-6 px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12">
              <div className="flex items-end gap-4">
                <div className="relative">
                  <Avatar className="h-24 w-24 border-4 border-background shadow-md">
                    <AvatarImage src={avatarSrc} alt={user?.name || "User"} />
                    <AvatarFallback className="text-2xl font-bold bg-primary text-primary-foreground">
                      {(user?.name || "U").slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <label className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border bg-background shadow hover:bg-accent">
                    <Camera className="h-4 w-4" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (!f) return
                        setSelectedFile(f)
                        setPreviewUrl(URL.createObjectURL(f))
                      }}
                    />
                  </label>
                </div>
                <div className="pb-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-bold tracking-tight">{user?.name || "User"}</h1>
                    <Badge variant="secondary">{roleName}</Badge>
                    {details.employeeId && <Badge variant="outline">ID: {details.employeeId}</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {details.designation ? `${details.designation} · ` : ""}
                    {user?.email}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    {details.phone && (
                      <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {details.phone}</span>
                    )}
                    {(details.city || details.country) && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" /> {[details.city, details.country].filter(Boolean).join(", ")}
                      </span>
                    )}
                    {user?.yeastarExt && (
                      <span className="inline-flex items-center gap-1">SIP Ext: <strong>{user.yeastarExt}</strong></span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button onClick={handleSaveProfile} disabled={savingProfile}>
                  {savingProfile ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  Save All Changes
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Detailed Profile Tabs */}
        <Tabs defaultValue="personal" className="space-y-4">
          <TabsList className="flex flex-wrap h-auto gap-1">
            <TabsTrigger value="personal" className="gap-1.5"><User className="h-4 w-4" /> Personal & Contact</TabsTrigger>
            <TabsTrigger value="work" className="gap-1.5"><Briefcase className="h-4 w-4" /> Organization & Work</TabsTrigger>
            <TabsTrigger value="social" className="gap-1.5"><Globe className="h-4 w-4" /> Social Handles</TabsTrigger>
            <TabsTrigger value="documents" className="gap-1.5"><FileText className="h-4 w-4" /> Documents & Images ({documents.length})</TabsTrigger>
            <TabsTrigger value="security" className="gap-1.5"><Shield className="h-4 w-4" /> Security</TabsTrigger>
          </TabsList>

          {/* PERSONAL & CONTACT */}
          <TabsContent value="personal">
            <form onSubmit={handleSaveProfile}>
              <Card>
                <CardHeader>
                  <CardTitle>Personal & Contact Information</CardTitle>
                  <CardDescription>Complete personal details, address, and emergency contact.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="name">Full Name *</Label>
                      <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="email">Email Address *</Label>
                      <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="phone">Primary Phone</Label>
                      <Input id="phone" placeholder="+977 98XXXXXXXX" value={details.phone || ""} onChange={(e) => updateDetail("phone", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="altPhone">Alternate Phone</Label>
                      <Input id="altPhone" placeholder="+977 98XXXXXXXX" value={details.alternatePhone || ""} onChange={(e) => updateDetail("alternatePhone", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="dob">Date of Birth</Label>
                      <Input id="dob" type="date" value={details.dateOfBirth || ""} onChange={(e) => updateDetail("dateOfBirth", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="gender">Gender</Label>
                      <select
                        id="gender"
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                        value={details.gender || ""}
                        onChange={(e) => updateDetail("gender", e.target.value)}
                      >
                        <option value="">Select gender</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor="bio">Bio / About</Label>
                      <Textarea id="bio" rows={3} placeholder="Short bio, responsibilities, or expertise..." value={details.bio || ""} onChange={(e) => updateDetail("bio", e.target.value)} />
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor="address">Street Address</Label>
                      <Input id="address" placeholder="Street, Ward, Tole" value={details.address || ""} onChange={(e) => updateDetail("address", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="city">City / District</Label>
                      <Input id="city" placeholder="Kathmandu" value={details.city || ""} onChange={(e) => updateDetail("city", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="country">Country</Label>
                      <Input id="country" placeholder="Nepal" value={details.country || ""} onChange={(e) => updateDetail("country", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="emgName">Emergency Contact Name</Label>
                      <Input id="emgName" value={details.emergencyContactName || ""} onChange={(e) => updateDetail("emergencyContactName", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="emgPhone">Emergency Contact Phone</Label>
                      <Input id="emgPhone" value={details.emergencyContactPhone || ""} onChange={(e) => updateDetail("emergencyContactPhone", e.target.value)} />
                    </div>
                  </div>
                  <Button type="submit" disabled={savingProfile}>
                    {savingProfile ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Save Personal Details
                  </Button>
                </CardContent>
              </Card>
            </form>
          </TabsContent>

          {/* ORGANIZATION & WORK */}
          <TabsContent value="work">
            <form onSubmit={handleSaveProfile}>
              <Card>
                <CardHeader>
                  <CardTitle>Organization & Work Details</CardTitle>
                  <CardDescription>Employment metadata, branch assignment, and digital signature.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Role</Label>
                      <Input value={roleName} disabled />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Assigned Branch</Label>
                      <Input value={branchName} disabled />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Department</Label>
                      <Input value={departmentName} disabled />
                    </div>
                    <div className="space-y-1.5">
                      <Label>SIP / VoIP Extension</Label>
                      <Input value={user?.yeastarExt || "Not assigned"} disabled />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="designation">Designation / Title</Label>
                      <Input id="designation" placeholder="e.g. Network Operations Lead" value={details.designation || ""} onChange={(e) => updateDetail("designation", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="employeeId">Employee ID</Label>
                      <Input id="employeeId" placeholder="EMP-001" value={details.employeeId || ""} onChange={(e) => updateDetail("employeeId", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="joiningDate">Joining Date</Label>
                      <Input id="joiningDate" type="date" value={details.joiningDate || ""} onChange={(e) => updateDetail("joiningDate", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Digital Signature Image</Label>
                      <div className="flex items-center gap-3">
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs hover:bg-accent">
                          <Upload className="h-3.5 w-3.5" />
                          Upload Signature
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0]
                              if (!f) return
                              setSignatureFile(f)
                              setSignaturePreview(URL.createObjectURL(f))
                            }}
                          />
                        </label>
                        {signatureSrc && (
                          <img src={signatureSrc} alt="Signature" className="h-10 rounded border bg-white px-2 object-contain" />
                        )}
                      </div>
                    </div>
                  </div>
                  <Button type="submit" disabled={savingProfile}>
                    {savingProfile ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Save Work Details
                  </Button>
                </CardContent>
              </Card>
            </form>
          </TabsContent>

          {/* SOCIAL HANDLES */}
          <TabsContent value="social">
            <form onSubmit={handleSaveProfile}>
              <Card>
                <CardHeader>
                  <CardTitle>Social Handles & Links</CardTitle>
                  <CardDescription>Connect your social profiles and personal website.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="linkedin">LinkedIn</Label>
                      <Input id="linkedin" placeholder="https://linkedin.com/in/..." value={details.socialHandles?.linkedin || ""} onChange={(e) => updateSocial("linkedin", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="facebook">Facebook</Label>
                      <Input id="facebook" placeholder="https://facebook.com/..." value={details.socialHandles?.facebook || ""} onChange={(e) => updateSocial("facebook", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="twitter">X / Twitter</Label>
                      <Input id="twitter" placeholder="https://x.com/..." value={details.socialHandles?.twitter || ""} onChange={(e) => updateSocial("twitter", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="github">GitHub</Label>
                      <Input id="github" placeholder="https://github.com/..." value={details.socialHandles?.github || ""} onChange={(e) => updateSocial("github", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="instagram">Instagram</Label>
                      <Input id="instagram" placeholder="https://instagram.com/..." value={details.socialHandles?.instagram || ""} onChange={(e) => updateSocial("instagram", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="website">Website / Portfolio</Label>
                      <Input id="website" placeholder="https://..." value={details.socialHandles?.website || ""} onChange={(e) => updateSocial("website", e.target.value)} />
                    </div>
                  </div>
                  <Button type="submit" disabled={savingProfile}>
                    {savingProfile ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Save Social Links
                  </Button>
                </CardContent>
              </Card>
            </form>
          </TabsContent>

          {/* DOCUMENTS & IMAGES */}
          <TabsContent value="documents" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Upload Documents & Verification Images</CardTitle>
                <CardDescription>Upload Citizenship/ID, PAN card, Employment Contract, Certificates, or Photos.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleUploadDocument} className="grid gap-4 md:grid-cols-4 items-end">
                  <div className="space-y-1.5">
                    <Label htmlFor="docLabel">Document Title</Label>
                    <Input id="docLabel" placeholder="e.g. Citizenship Front" value={docLabel} onChange={(e) => setDocLabel(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="docCat">Category</Label>
                    <select
                      id="docCat"
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value)}
                    >
                      <option value="Citizenship / National ID">Citizenship / National ID</option>
                      <option value="PAN / Tax Document">PAN / Tax Document</option>
                      <option value="Passport / License">Passport / License</option>
                      <option value="Employment Contract">Employment Contract</option>
                      <option value="Certificate / Resume">Certificate / Resume</option>
                      <option value="Other Image / File">Other Image / File</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="docFile">File (Image / PDF)</Label>
                    <Input id="docFile" type="file" accept="image/*,.pdf,.doc,.docx" onChange={(e) => setDocFile(e.target.files?.[0] || null)} />
                  </div>
                  <Button type="submit" disabled={uploadingDoc || !docFile}>
                    {uploadingDoc ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                    Upload Document
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Uploaded Documents ({documents.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {documents.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-6 text-center">No documents uploaded yet.</p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {documents.map((doc) => {
                      const fileUrl = buildAssetUrl(doc.url)
                      const isImage = doc.mimeType?.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(doc.fileName || "")
                      return (
                        <div key={doc.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {isImage ? (
                              <img src={fileUrl} alt={doc.label} className="h-12 w-12 rounded object-cover border shrink-0" />
                            ) : (
                              <div className="flex h-12 w-12 items-center justify-center rounded border bg-muted shrink-0">
                                <FileText className="h-5 w-5 text-muted-foreground" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-medium text-sm truncate">{doc.label}</div>
                              <div className="text-xs text-muted-foreground truncate">{doc.category} · {doc.fileName}</div>
                              <div className="text-[11px] text-muted-foreground">{new Date(doc.uploadedAt).toLocaleString()}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button asChild variant="outline" size="icon" className="h-8 w-8">
                              <a href={fileUrl} target="_blank" rel="noreferrer" title="View / Download">
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-500" onClick={() => void handleDeleteDocument(doc.id)} title="Delete">
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* SECURITY */}
          <TabsContent value="security" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-primary" />
                  Change Password
                </CardTitle>
                <CardDescription>Ensure your account stays secure by using a strong password.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                  <div className="space-y-1.5">
                    <Label htmlFor="currentPassword">Current Password</Label>
                    <Input id="currentPassword" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="newPassword">New Password</Label>
                    <Input id="newPassword" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={6} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="confirmPassword">Confirm New Password</Label>
                    <Input id="confirmPassword" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={6} />
                  </div>
                  <Button type="submit" disabled={savingPassword}>
                    {savingPassword ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <KeyRound className="mr-2 h-4 w-4" />}
                    Update Password
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Shield className="h-5 w-5 text-primary" />
                      Two-Factor Authentication (2FA)
                    </CardTitle>
                    <CardDescription>
                      Protect your account with an Authenticator App (Google Authenticator, Authy, Microsoft Authenticator).
                    </CardDescription>
                  </div>
                  <Badge variant={twoFactorEnabled ? "default" : "secondary"}>
                    {twoFactorEnabled ? "Enabled" : "Disabled"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {twoFactorEnabled ? (
                  <form onSubmit={handleDisable2fa} className="space-y-3 max-w-md">
                    <p className="text-sm text-muted-foreground">
                      2FA is currently active on your account. Enter your current password or a 6-digit authenticator code to disable it.
                    </p>
                    <Input
                      type="password"
                      placeholder="Current password or 6-digit code"
                      value={disableTwoFactorInput}
                      onChange={(e) => setDisableTwoFactorInput(e.target.value)}
                      required
                    />
                    <Button type="submit" variant="destructive" disabled={busy2fa}>
                      {busy2fa && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Disable 2FA
                    </Button>
                  </form>
                ) : twoFactorSetupData ? (
                  <div className="grid gap-4 md:grid-cols-[200px_1fr] items-start">
                    <div className="rounded-xl border bg-white p-3 w-fit">
                      <QRCodeSVG value={twoFactorSetupData.otpauthUrl} size={172} />
                    </div>
                    <form onSubmit={handleEnable2fa} className="space-y-3 max-w-md">
                      <div className="text-sm">
                        <p className="font-medium">1. Scan this QR code in your Authenticator app</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Manual Secret: <code className="rounded bg-muted px-1.5 py-0.5 font-mono">{twoFactorSetupData.secret}</code>
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="totpVerify">2. Enter 6-digit verification code</Label>
                        <Input
                          id="totpVerify"
                          placeholder="123456"
                          maxLength={6}
                          value={twoFactorCode}
                          onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ""))}
                          required
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <Button type="submit" disabled={busy2fa || twoFactorCode.length !== 6}>
                          {busy2fa && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Verify & Enable 2FA
                        </Button>
                        <Button type="button" variant="outline" onClick={() => setTwoFactorSetupData(null)}>
                          Cancel
                        </Button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      Add an extra layer of security to your Kashtrix account and OAuth SSO logins.
                    </p>
                    <Button onClick={handleStart2faSetup} disabled={busy2fa}>
                      {busy2fa ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Shield className="mr-2 h-4 w-4" />}
                      Setup Authenticator App (2FA)
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Developer & API Access</CardTitle>
                <CardDescription>Manage scoped Bearer API tokens for external CMS/OSS-BSS integrations.</CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild variant="outline">
                  <Link href="/settings/api-tokens">
                    <KeyRound className="mr-2 h-4 w-4" />
                    Open API Tokens & Documentation
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}
