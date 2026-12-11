import React, { useState, useEffect } from 'react';
import { supabase } from '../utils/supabase';
import { useNavigate, Link, useParams } from 'react-router-dom';
import FormBuilder from '../components/FormBuilder';
import { ArrowLeft, Save, Plus, Upload, Loader2 } from 'lucide-react';
import { compressImage } from '../utils/imageCompressor';

export default function AdminCreateCompetition() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = !!id;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState('');
  const [prizes, setPrizes] = useState('');
  const [type, setType] = useState('solo');
  const [maxTeamSize, setMaxTeamSize] = useState(4);
  const [deadline, setDeadline] = useState('');
  const [submissionStart, setSubmissionStart] = useState('');
  const [submissionEnd, setSubmissionEnd] = useState('');

  const [sponsors, setSponsors] = useState([]);
  const [newSponsorName, setNewSponsorName] = useState('');
  const [newSponsorLogo, setNewSponsorLogo] = useState('');
  const [newSponsorUrl, setNewSponsorUrl] = useState('');
  const [sponsorLogoFile, setSponsorLogoFile] = useState(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [sponsorUploadError, setSponsorUploadError] = useState('');
  const [signatureUrl, setSignatureUrl] = useState('');
  const [signatureFile, setSignatureFile] = useState(null);

  const [customFields, setCustomFields] = useState([
    { id: 'field_uni', label: 'University', type: 'text', required: true },
    { id: 'field_dept', label: 'Department', type: 'text', required: true }
  ]);

  const [rankingStructure, setRankingStructure] = useState([
    { placement: 1, title: 'Champion', points: 100 },
    { placement: 2, title: '1st Runner Up', points: 60 },
    { placement: 3, title: '2nd Runner Up', points: 40 }
  ]);
  const [hasRankingCol, setHasRankingCol] = useState(false);

  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function checkColumn() {
      try {
        const { data, error } = await supabase.from('competitions').select('*').limit(1);
        if (!error && data && data.length > 0) {
          if ('ranking_structure' in data[0]) {
            setHasRankingCol(true);
          }
        } else {
          const { error: testErr } = await supabase.from('competitions').select('ranking_structure').limit(1);
          if (!testErr) {
            setHasRankingCol(true);
          }
        }
      } catch (e) {
        console.error('Error checking ranking_structure column:', e);
      }
    }
    checkColumn();
  }, []);

  useEffect(() => {
    if (!isEditMode) return;

    async function loadCompetition() {
      try {
        setFetchLoading(true);
        const { data, error: fetchErr } = await supabase
          .from('competitions')
          .select('*')
          .eq('id', id)
          .maybeSingle();

        if (fetchErr) throw fetchErr;
        if (data) {
          setTitle(data.title || '');
          setDescription(data.description || '');
          setRules(data.rules || '');
          setPrizes(data.prizes || '');
          setType(data.type || 'solo');
          setMaxTeamSize(data.max_team_size || 4);

          if (data.deadline) {
            const date = new Date(data.deadline);
            const offset = date.getTimezoneOffset();
            const localDate = new Date(date.getTime() - (offset * 60 * 1000));
            setDeadline(localDate.toISOString().slice(0, 16));
          }
          if (data.submission_start) {
            const date = new Date(data.submission_start);
            const offset = date.getTimezoneOffset();
            const localDate = new Date(date.getTime() - (offset * 60 * 1000));
            setSubmissionStart(localDate.toISOString().slice(0, 16));
          }
          if (data.submission_end) {
            const date = new Date(data.submission_end);
            const offset = date.getTimezoneOffset();
            const localDate = new Date(date.getTime() - (offset * 60 * 1000));
            setSubmissionEnd(localDate.toISOString().slice(0, 16));
          }
          setCustomFields(data.custom_fields || []);
          setSponsors(data.sponsors || []);
          setSignatureUrl(data.signature_url || '');
          if (data.ranking_structure) {
            setRankingStructure(data.ranking_structure);
          }
        }
      } catch (err) {
        console.error('Error fetching competition:', err.message);
        setError('Failed to load competition details.');
      } finally {
        setFetchLoading(false);
      }
    }

    loadCompetition();
  }, [id, isEditMode]);

  const handleAddSponsor = async () => {
    if (!newSponsorName.trim()) return;
    setUploadingLogo(true);
    setSponsorUploadError('');
    let uploadedLogoUrl = newSponsorLogo.trim() || null;

    try {
      if (sponsorLogoFile) {
        const compressedLogoFile = await compressImage(sponsorLogoFile, { maxWidth: 600, maxHeight: 600 });
        const fileExt = compressedLogoFile.name.split('.').pop();
        const fileName = `logo_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
        const filePath = `sponsors/${fileName}`;

        const { error: uploadErr } = await supabase.storage
          .from('challenge-submissions')
          .upload(filePath, compressedLogoFile, {
            cacheControl: '3600',
            upsert: true
          });

        if (uploadErr) throw uploadErr;

        const { data: { publicUrl } } = supabase.storage
          .from('challenge-submissions')
          .getPublicUrl(filePath);

        uploadedLogoUrl = publicUrl;
      }

      const newSponsor = {
        name: newSponsorName.trim(),
        logo_url: uploadedLogoUrl,
        website_url: newSponsorUrl.trim() || null
      };

      setSponsors([...sponsors, newSponsor]);
      setNewSponsorName('');
      setNewSponsorLogo('');
      setNewSponsorUrl('');
      setSponsorLogoFile(null);
    } catch (err) {
      console.error('Logo upload failed:', err.message);
      setSponsorUploadError('Failed to upload logo image.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveSponsor = (index) => {
    setSponsors(sponsors.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      let finalSignatureUrl = signatureUrl;

      if (signatureFile) {
        const compressedSigFile = await compressImage(signatureFile, { maxWidth: 500, maxHeight: 200 });
        const fileExt = compressedSigFile.name.split('.').pop();
        const fileName = `sig_${Date.now()}_${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
        const filePath = `signatures/${fileName}`;

        const { error: uploadErr } = await supabase.storage
          .from('challenge-submissions')
          .upload(filePath, compressedSigFile, {
            cacheControl: '3600',
            upsert: true
          });

        if (uploadErr) throw uploadErr;

        const { data: { publicUrl } } = supabase.storage
          .from('challenge-submissions')
          .getPublicUrl(filePath);

        finalSignatureUrl = publicUrl;
      }

      const payload = {
        title,
        description,
        rules,
        prizes,
        type,
        max_team_size: type === 'team' ? maxTeamSize : 1,
        deadline,
        registration_deadline: deadline,
        submission_start: submissionStart || null,
        submission_end: submissionEnd || null,
        custom_fields: customFields,
        sponsors: sponsors,
        signature_url: finalSignatureUrl
      };

      if (hasRankingCol) {
        payload.ranking_structure = rankingStructure;
      }

      let query;
      if (isEditMode) {
        query = supabase
          .from('competitions')
          .update(payload)
          .eq('id', id);
      } else {
        query = supabase
          .from('competitions')
          .insert([{ ...payload, status: 'draft' }]);
      }

      const { error: queryErr } = await query;
      if (queryErr) throw queryErr;

      navigate('/admin');
    } catch (err) {
      setError(err.message || 'Failed to save competition.');
    } finally {
      setLoading(false);
    }
  };

  if (fetchLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#1E40AF] dark:border-[#60A5FA] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Link to="/admin" className="inline-flex items-center gap-2 text-sm font-medium text-[#4A5C58] dark:text-[#A1A1A6] hover:text-[#1E40AF] dark:hover:text-[#60A5FA] transition-colors">
        <ArrowLeft className="w-4 h-4" strokeWidth={1.5} /> Back to console
      </Link>

      <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl p-6 sm:p-8 space-y-8">
        <div className="border-b border-[#0F1C1A]/10 dark:border-white/10 pb-5">
          <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-[#0F1C1A] dark:text-[#EDEDED]">
            {isEditMode ? 'Edit competition details' : 'Create new competition'}
          </h1>
          <p className="text-xs text-[#4A5C58] dark:text-[#A1A1A6] mt-1">
            Configure segment overview, rules, prizes, sponsor logos, scoring tiers, and custom registration fields.
          </p>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 rounded-lg p-3 text-xs flex items-center gap-2">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
                Challenge title
              </label>
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. EWU Robocup Season 2026"
                className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-sm text-[#0F1C1A] dark:text-[#EDEDED]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
                Registration deadline
              </label>
              <input
                required
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-sm text-[#0F1C1A] dark:text-[#EDEDED]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
                Submission window start
              </label>
              <input
                required
                type="datetime-local"
                value={submissionStart}
                onChange={(e) => setSubmissionStart(e.target.value)}
                className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-sm text-[#0F1C1A] dark:text-[#EDEDED]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
                Submission window end
              </label>
              <input
                required
                type="datetime-local"
                value={submissionEnd}
                onChange={(e) => setSubmissionEnd(e.target.value)}
                className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-sm text-[#0F1C1A] dark:text-[#EDEDED]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
                Participation type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-sm text-[#0F1C1A] dark:text-[#EDEDED]"
              >
                <option value="solo">Solo participant</option>
                <option value="team">Team segment</option>
              </select>
            </div>

            {type === 'team' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
                  Max team size
                </label>
                <input
                  required
                  type="number"
                  min="2"
                  max="10"
                  value={maxTeamSize}
                  onChange={(e) => setMaxTeamSize(parseInt(e.target.value))}
                  className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-sm text-[#0F1C1A] dark:text-[#EDEDED]"
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
              Description
            </label>
            <textarea
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-sm text-[#0F1C1A] dark:text-[#EDEDED] min-h-[100px]"
              placeholder="Outline the research scope and segment deliverables"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
                Rulebook & guidelines
              </label>
              <textarea
                required
                value={rules}
                onChange={(e) => setRules(e.target.value)}
                className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-sm text-[#0F1C1A] dark:text-[#EDEDED] min-h-[150px]"
                placeholder="1. Submissions must be original..."
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
                Prizes & recognition
              </label>
              <textarea
                required
                value={prizes}
                onChange={(e) => setPrizes(e.target.value)}
                className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-sm text-[#0F1C1A] dark:text-[#EDEDED] min-h-[150px]"
                placeholder="Winner: Certificate of Excellence and research recognition..."
              />
            </div>
          </div>

          {/* Organizer Signature */}
          <div className="pt-6 border-t border-[#0F1C1A]/10 dark:border-white/10 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-[#0F1C1A] dark:text-[#EDEDED]">Official organizer signature</h2>
              <p className="text-xs text-[#4A5C58] dark:text-[#A1A1A6] mt-1">
                Placed on generated participation and winner certificates.
              </p>
            </div>

            <div className="bg-[#F3F7F6] dark:bg-[#0B1614] p-4 rounded-xl border border-[#0F1C1A]/12 dark:border-white/10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
                    Signature image (recommended 300x120 px transparent PNG)
                  </label>
                  {signatureFile ? (
                    <div className="flex items-center justify-between bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-lg px-3.5 py-2.5 text-xs">
                      <span className="truncate font-medium text-[#0F1C1A] dark:text-[#EDEDED]">{signatureFile.name}</span>
                      <button
                        type="button"
                        onClick={() => setSignatureFile(null)}
                        className="text-red-600 dark:text-red-400 hover:underline font-medium ml-2 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Paste image URL (optional)"
                        value={signatureUrl}
                        onChange={(e) => setSignatureUrl(e.target.value)}
                        className="flex-grow bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-sm text-[#0F1C1A] dark:text-[#EDEDED]"
                      />
                      <label className="bg-[#E8F0EE] hover:bg-[#E5DEC9] dark:bg-[#1A2B27] dark:hover:bg-[#2E2E32] border border-[#0F1C1A]/15 dark:border-white/12 text-[#0F1C1A] dark:text-[#EDEDED] px-3.5 py-2.5 rounded-lg text-xs font-medium cursor-pointer transition-colors shrink-0 flex items-center gap-1.5">
                        <Upload className="w-4 h-4" strokeWidth={1.5} />
                        <span>Upload</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files[0]) {
                              setSignatureFile(e.target.files[0]);
                            }
                          }}
                        />
                      </label>
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-center justify-center p-3 border border-dashed border-[#0F1C1A]/20 dark:border-white/15 rounded-lg bg-[#FFFFFF] dark:bg-[#12201D] min-h-[90px]">
                  {signatureFile ? (
                    <div className="text-center space-y-1">
                      <img
                        src={URL.createObjectURL(signatureFile)}
                        alt="Signature preview"
                        className="max-h-[60px] object-contain mx-auto"
                      />
                      <span className="text-[11px] text-[#6B7C77] dark:text-[#85858B]">Selected signature preview</span>
                    </div>
                  ) : signatureUrl ? (
                    <div className="text-center space-y-1">
                      <img
                        src={signatureUrl}
                        alt="Signature preview"
                        className="max-h-[60px] object-contain mx-auto"
                      />
                      <span className="text-[11px] text-[#6B7C77] dark:text-[#85858B]">Saved signature preview</span>
                    </div>
                  ) : (
                    <div className="text-center text-xs text-[#6B7C77] dark:text-[#85858B]">
                      No signature uploaded yet
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Sponsors */}
          <div className="pt-6 border-t border-[#0F1C1A]/10 dark:border-white/10 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-[#0F1C1A] dark:text-[#EDEDED]">Competition sponsors</h2>
              <p className="text-xs text-[#4A5C58] dark:text-[#A1A1A6] mt-1">
                Displayed on challenge details, participant credentials, and certificates.
              </p>
            </div>

            {sponsorUploadError && (
              <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 rounded-lg p-2.5 text-xs">
                {sponsorUploadError}
              </div>
            )}

            <div className="bg-[#F3F7F6] dark:bg-[#0B1614] p-5 rounded-xl border border-[#0F1C1A]/12 dark:border-white/10 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">Sponsor name</label>
                  <input
                    type="text"
                    placeholder="e.g. Google Cloud"
                    value={newSponsorName}
                    onChange={(e) => setNewSponsorName(e.target.value)}
                    className="w-full bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">Sponsor logo (file or URL)</label>
                  {sponsorLogoFile ? (
                    <div className="flex items-center justify-between bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3 py-2 text-xs h-[34px]">
                      <span className="truncate font-medium text-[#0F1C1A] dark:text-[#EDEDED] max-w-[150px]">{sponsorLogoFile.name}</span>
                      <button
                        type="button"
                        onClick={() => setSponsorLogoFile(null)}
                        className="text-red-600 dark:text-red-400 hover:underline font-medium ml-2 shrink-0 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="Paste image URL"
                        value={newSponsorLogo}
                        onChange={(e) => setNewSponsorLogo(e.target.value)}
                        className="flex-1 bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
                      />
                      <label className="bg-[#E8F0EE] hover:bg-[#E5DEC9] dark:bg-[#1A2B27] dark:hover:bg-[#2E2E32] border border-[#0F1C1A]/15 dark:border-white/12 text-[#0F1C1A] dark:text-[#EDEDED] px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors shrink-0 flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5 text-[#1E40AF] dark:text-[#60A5FA]" strokeWidth={1.5} />
                        <span>Upload</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files[0]) {
                              setSponsorLogoFile(e.target.files[0]);
                              setNewSponsorLogo('');
                            }
                          }}
                        />
                      </label>
                    </div>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">Website link (optional)</label>
                  <input
                    type="url"
                    placeholder="https://example.com"
                    value={newSponsorUrl}
                    onChange={(e) => setNewSponsorUrl(e.target.value)}
                    className="w-full bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleAddSponsor}
                  disabled={uploadingLogo || !newSponsorName.trim()}
                  className="bg-[#1E40AF] hover:bg-[#1E3A8A] disabled:opacity-50 text-[#FFFFFF] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#0B1614] font-medium px-4 py-2 rounded-lg text-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:pointer-events-none"
                >
                  {uploadingLogo ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                      <span>Uploading logo...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" strokeWidth={1.5} />
                      <span>Add sponsor</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {sponsors.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
                {sponsors.map((sp, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/12 dark:border-white/10 rounded-lg">
                    <div className="flex items-center gap-2 truncate">
                      {sp.logo_url ? (
                        <img
                          src={sp.logo_url}
                          alt={sp.name}
                          className="w-6 h-6 object-contain rounded border border-[#0F1C1A]/10 bg-white"
                          onError={(e) => { e.target.style.display = 'none'; }}
                        />
                      ) : (
                        <div className="w-6 h-6 rounded bg-[#E8F0EE] dark:bg-[#1A2B27] flex items-center justify-center text-[10px] font-semibold text-[#1E40AF] dark:text-[#60A5FA]">
                          {sp.name[0].toUpperCase()}
                        </div>
                      )}
                      <div className="truncate">
                        <p className="text-xs font-semibold text-[#0F1C1A] dark:text-[#EDEDED] truncate">{sp.name}</p>
                        {sp.website_url && (
                          <a href={sp.website_url} target="_blank" rel="noopener noreferrer" className="text-[11px] text-[#1E40AF] dark:text-[#60A5FA] hover:underline truncate block">
                            {sp.website_url.replace(/^https?:\/\//, '')}
                          </a>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveSponsor(idx)}
                      className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline px-2 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Dynamic Ranking Structure */}
          <div className="pt-6 border-t border-[#0F1C1A]/10 dark:border-white/10 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-[#0F1C1A] dark:text-[#EDEDED]">Ranks & score schema</h2>
              <p className="text-xs text-[#4A5C58] dark:text-[#A1A1A6] mt-1">
                Define available ranks and point values selectable when declaring winners.
              </p>
            </div>

            <div className="space-y-2.5">
              {rankingStructure.map((rank, index) => (
                <div key={index} className="flex flex-col sm:flex-row gap-3 items-end sm:items-center bg-[#F3F7F6] dark:bg-[#0B1614] p-3.5 rounded-lg border border-[#0F1C1A]/12 dark:border-white/10">
                  <div className="w-full sm:w-20 space-y-1">
                    <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">Rank</label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={rank.placement}
                      onChange={(e) => {
                        const val = parseInt(e.target.value) || 1;
                        const newRanks = [...rankingStructure];
                        newRanks[index].placement = val;
                        setRankingStructure(newRanks);
                      }}
                      className="w-full bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED] font-mono tabular"
                    />
                  </div>

                  <div className="w-full flex-grow space-y-1">
                    <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">Title (e.g. Champion, Best Research)</label>
                    <input
                      type="text"
                      required
                      value={rank.title}
                      onChange={(e) => {
                        const newRanks = [...rankingStructure];
                        newRanks[index].title = e.target.value;
                        setRankingStructure(newRanks);
                      }}
                      className="w-full bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
                    />
                  </div>

                  <div className="w-full sm:w-24 space-y-1">
                    <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">Points</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={rank.points}
                      onChange={(e) => {
                        const val = parseInt(e.target.value) || 0;
                        const newRanks = [...rankingStructure];
                        newRanks[index].points = val;
                        setRankingStructure(newRanks);
                      }}
                      className="w-full bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED] font-mono tabular"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setRankingStructure(rankingStructure.filter((_, i) => i !== index));
                    }}
                    className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline px-2 py-2 shrink-0 self-end sm:self-auto cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() => {
                  const maxPlacement = rankingStructure.reduce((max, r) => r.placement > max ? r.placement : max, 0);
                  setRankingStructure([
                    ...rankingStructure,
                    { placement: maxPlacement + 1, title: `Runner Up ${maxPlacement + 1}`, points: Math.max(0, 50 - maxPlacement * 10) }
                  ]);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#E8F0EE] hover:bg-[#E5DEC9] dark:bg-[#1A2B27] dark:hover:bg-[#2E2E32] text-[#0F1C1A] dark:text-[#EDEDED] rounded-lg text-xs font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Add rank tier</span>
              </button>
            </div>
          </div>

          <div className="pt-6 border-t border-[#0F1C1A]/10 dark:border-white/10">
            <FormBuilder
              fields={customFields}
              onChange={setCustomFields}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#1E40AF] hover:bg-[#1E3A8A] text-[#FFFFFF] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#0B1614] font-medium py-3 rounded-lg transition-colors flex justify-center items-center gap-2 text-sm disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Save className="w-4 h-4" strokeWidth={1.5} />
                <span>{isEditMode ? 'Save competition changes' : 'Save challenge draft'}</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
