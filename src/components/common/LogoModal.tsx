import React, { useState, useRef } from 'react';
import { Modal } from './Modal.js';
import { useLogo } from '../../context/LogoContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { Upload, Link, RotateCcw, Check, AlertTriangle, Sparkles, Loader2 } from 'lucide-react';

export const LogoModal: React.FC = () => {
  const { isModalOpen, closeLogoModal, logoUrl, setLogoUrl, resetToDefaultLogo } = useLogo();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<'upload' | 'url'>('upload');
  const [urlInput, setUrlInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isModalOpen) return null;
  if (user?.role !== 'Admin' && user?.role !== 'Coordinator') {
    return (
      <Modal isOpen={isModalOpen} onClose={closeLogoModal} title="Access Denied" maxWidth="sm">
        <div className="text-center py-4 space-y-3">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
          <p className="text-xs text-slate-600">
            Only users with <strong>Admin</strong> or <strong>Coordinator</strong> access can update the system logo.
          </p>
          <button
            onClick={closeLogoModal}
            className="px-4 py-2 text-xs font-semibold bg-slate-100 rounded-lg text-slate-700"
          >
            Close
          </button>
        </div>
      </Modal>
    );
  }

  const optimizeImageFile = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      if (file.type === 'image/svg+xml') {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          // Standardize logo dimension to max 480px width or height for optimal database sync & crisp rendering
          const maxDim = 480;
          let width = img.width;
          let height = img.height;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(e.target?.result as string);
            return;
          }

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);

          // Export as PNG with transparent background preservation
          const compressed = canvas.toDataURL('image/png', 0.92);
          resolve(compressed);
        };
        img.onerror = () => resolve(e.target?.result as string);
        img.src = e.target?.result as string;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const processImageFile = async (file: File) => {
    setError(null);

    // Validate size (max 8MB)
    if (file.size > 8 * 1024 * 1024) {
      setError('Image file is too large. Maximum file size is 8 MB.');
      return;
    }

    // Validate type
    if (!['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'].includes(file.type)) {
      setError('Unsupported image format. Please use PNG, JPG, WebP, or SVG.');
      return;
    }

    try {
      const optimized = await optimizeImageFile(file);
      setSelectedFile(optimized);
    } catch {
      setError('Failed to process image file. Please try again.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          processImageFile(file);
          e.preventDefault();
          break;
        }
      }
    }
  };

  const handleSave = async () => {
    setError(null);
    let targetUrl = '';

    if (activeTab === 'upload') {
      if (!selectedFile) {
        setError('Please select a logo image file first.');
        return;
      }
      targetUrl = selectedFile;
    } else {
      if (!urlInput.trim()) {
        setError('Please enter a logo image URL.');
        return;
      }
      targetUrl = urlInput.trim();
    }

    setLoading(true);
    try {
      await setLogoUrl(targetUrl);
      closeLogoModal();
      setSelectedFile(null);
      setUrlInput('');
    } catch (err: any) {
      setError(err.message || 'Failed to save system logo.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    setLoading(true);
    try {
      await resetToDefaultLogo();
      setConfirmReset(false);
      closeLogoModal();
      setSelectedFile(null);
      setUrlInput('');
    } catch (err: any) {
      setError('Failed to reset logo to default.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isModalOpen}
      onClose={closeLogoModal}
      title="Grand Indonesia System Logo Settings"
      subtitle="Administrators Only · Update the logo shown in the Header, Sidebar & Login Portal"
      maxWidth="lg"
    >
      <div className="space-y-4" onPaste={handlePaste}>
        {error && (
          <div className="p-3 bg-[#FDF0F1] border border-[#F4C5CA] rounded-lg flex items-center gap-2 text-xs text-[#C53B49]">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#C53B49]" />
            <span>{error}</span>
          </div>
        )}

        {/* Tab selection */}
        <div className="flex border-b border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`flex-1 py-2 text-xs font-bold border-b-2 transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'upload'
                ? 'border-[#0F766E] text-[#0F172A]'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload File / Drag &amp; Drop</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('url')}
            className={`flex-1 py-2 text-xs font-bold border-b-2 transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'url'
                ? 'border-[#0F766E] text-[#0F172A]'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Link className="w-3.5 h-3.5" />
            <span>Image Link / URL</span>
          </button>
        </div>

        {activeTab === 'upload' ? (
          <div>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                dragOver
                  ? 'border-[#0D9488] bg-[#F0FDFA]'
                  : 'border-[#E2E8F0] hover:border-[#0F766E] bg-[#F8FAFC] hover:bg-[#F0FDFA]/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png, image/jpeg, image/svg+xml, image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
              <div className="w-12 h-12 rounded-xl bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center mx-auto mb-3 shadow-xs">
                <Upload className="w-6 h-6" />
              </div>
              <p className="text-xs font-bold text-[#0F172A]">
                Click to select a logo file, or drag &amp; drop it here
              </p>
              <p className="text-[11px] text-[#64748B] mt-1">
                You can also <strong>Paste (Ctrl+V / Cmd+V)</strong> an image directly from clipboard.
              </p>
              <p className="text-[10px] text-[#597894] mt-2 font-mono">
                Supports PNG, JPG, SVG, WebP (Max. 8MB)
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#0F172A]">
              Logo Image URL:
            </label>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setSelectedFile(e.target.value);
              }}
              placeholder="https://example.com/logo-grand-indonesia.png"
              className="w-full text-xs px-3 py-2.5 border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/25 focus:border-[#0D9488] font-mono text-[#1E293B]"
            />
            <p className="text-[11px] text-[#64748B]">
              Ensure the link is publicly accessible and points directly to an image file.
            </p>
          </div>
        )}

        {/* Live Preview Section */}
        {selectedFile && (
          <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F172A] uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#0D9488]" />
                <span>Logo Preview:</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setUrlInput('');
                }}
                className="text-xs text-[#0F766E] hover:underline font-semibold cursor-pointer"
              >
                Clear Selection
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Header preview */}
              <div className="p-3 bg-white rounded-lg border border-[#E2E8F0] shadow-2xs">
                <div className="text-[10px] font-bold text-[#64748B] mb-1.5 uppercase">Header &amp; Sidebar View</div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl border border-[#E2E8F0] bg-white p-1 flex items-center justify-center shadow-xs overflow-hidden">
                    <img
                      src={selectedFile}
                      alt="Preview Logo"
                      className="w-full h-full object-contain"
                      onError={() => setError('Failed to load image from the provided source.')}
                    />
                  </div>
                  <div>
                    <div className="font-extrabold text-xs text-[#0F172A] tracking-wider">
                      GRAND <span className="text-[#0F766E]">INDONESIA</span>
                    </div>
                    <div className="text-[10px] text-[#64748B]">Vertical Transportation Engineering</div>
                  </div>
                </div>
              </div>

              {/* Login card preview */}
              <div className="p-3 bg-white rounded-lg border border-[#E2E8F0] shadow-2xs text-center flex flex-col items-center justify-center">
                <div className="text-[10px] font-bold text-[#64748B] mb-1.5 uppercase">Login View</div>
                <div className="w-16 h-16 rounded-xl border-2 border-[#0F766E]/30 bg-white p-1.5 shadow-md flex items-center justify-center overflow-hidden mb-1">
                  <img
                    src={selectedFile}
                    alt="Preview Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="text-[11px] font-black text-[#0F172A] tracking-wider">
                  GRAND <span className="text-[#0F766E]">INDONESIA</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
          {logoUrl ? (
            confirmReset ? (
              <div className="flex items-center gap-1.5 p-1 bg-[#F0FDFA] border border-[#E2E8F0] rounded-lg">
                <span className="text-[11px] text-[#0F172A] font-semibold px-2">Reset to default logo?</span>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={loading}
                  className="px-2.5 py-1 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded transition-colors cursor-pointer"
                >
                  Yes, Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-1 text-xs text-[#334155] hover:bg-white rounded transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#334155] hover:text-[#0F172A] hover:bg-[#F0FDFA] rounded-lg transition-colors border border-[#E2E8F0] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Default Logo</span>
              </button>
            )
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closeLogoModal}
              className="px-4 py-2 text-xs font-semibold text-[#334155] bg-[#F8FAFC] hover:bg-[#F0FDFA] border border-[#E2E8F0] rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={loading || !selectedFile}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving Logo...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Apply Logo</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
