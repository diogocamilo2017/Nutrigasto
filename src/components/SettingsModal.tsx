import React, { useState, useEffect } from "react";
import { X, Save, Key, Cpu, HelpCircle, Check, Loader2, AlertCircle, Play } from "lucide-react";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<"gemini" | "openai" | "anthropic" | "lmstudio">("gemini");
  const [loading, setLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form states
  const [settings, setSettings] = useState<Record<string, string>>({
    active_provider: "gemini",
    openai_key: "",
    openai_model: "gpt-4o-mini",
    gemini_key: "",
    gemini_model: "gemini-2.0-flash",
    anthropic_key: "",
    anthropic_model: "claude-3-5-sonnet-20241022",
    lmstudio_url: "http://192.168.0.6:1234",
    lmstudio_model: "local-model"
  });

  // LM Studio connection testing states
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; models?: string[] } | null>(null);

  // Load settings on mount / open
  useEffect(() => {
    if (isOpen) {
      fetchSettings();
    }
  }, [isOpen]);

  const fetchSettings = async () => {
    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        const data = await res.json();
        if (data.settings) {
          setSettings((prev) => ({ ...prev, ...data.settings }));
          if (data.settings.active_provider) {
            setActiveTab(data.settings.active_provider as any);
          }
        }
      }
    } catch (err) {
      console.error("Erro ao carregar configurações:", err);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSaveSuccess(false);

    try {
      const payload = {
        ...settings,
        active_provider: activeTab // Sync active provider with selected tab
      };

      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error("Erro ao salvar configurações no servidor.");

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      
      // Auto-reload config state in frontend
      window.dispatchEvent(new CustomEvent("settings-updated"));
    } catch (err: any) {
      setError(err.message || "Erro desconhecido ao salvar.");
    } finally {
      setLoading(false);
    }
  };

  const testLMStudioConnection = async () => {
    setTestLoading(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/settings/test-lmstudio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: settings.lmstudio_url })
      });
      
      if (!res.ok) {
        throw new Error(`Servidor HTTP respondeu com status ${res.status}`);
      }

      const data = await res.json();
      setTestResult(data);
      
      // If models found, auto-fill the model name if it's the default placeholder
      if (data.success && data.models && data.models.length > 0) {
        if (settings.lmstudio_model === "local-model" || !settings.lmstudio_model) {
          setSettings(prev => ({ ...prev, lmstudio_model: data.models[0] }));
        }
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: `Erro na requisição: ${err.message}`
      });
    } finally {
      setTestLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-100 shadow-2xl overflow-hidden animate-fade-in">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <Cpu className="h-4.5 w-4.5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-800 uppercase tracking-wide">Configurações de IA</h2>
              <p className="text-[10px] text-slate-400 font-medium">Gerencie suas credenciais de IA e conexões locais</p>
            </div>
          </div>
          <button 
            type="button" 
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-50 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex flex-col">
          
          {/* Provider Tabs selector */}
          <div className="flex border-b border-slate-100 bg-[#F8FAFC]">
            {[
              { id: "gemini", name: "Gemini", color: "border-emerald-500 text-emerald-700" },
              { id: "openai", name: "OpenAI", color: "border-emerald-500 text-emerald-700" },
              { id: "anthropic", name: "Anthropic", color: "border-emerald-500 text-emerald-700" },
              { id: "lmstudio", name: "LM Studio", color: "border-violet-500 text-violet-700" }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id as any);
                  setTestResult(null);
                }}
                className={`flex-1 py-3 text-xs font-bold text-center border-b-2 transition
                  ${activeTab === tab.id 
                    ? `${tab.color} bg-white` 
                    : "border-transparent text-slate-400 hover:text-slate-700 hover:bg-slate-100/40"
                  }`}
              >
                {tab.name}
              </button>
            ))}
          </div>

          {/* Form Content body */}
          <div className="p-6 space-y-5 min-h-[220px]">

            {/* GEMINI TAB */}
            {activeTab === "gemini" && (
              <div className="space-y-4">
                <div className="p-3 bg-emerald-50/50 border border-emerald-100/50 rounded-xl text-emerald-800 text-[11px] leading-relaxed">
                  <strong>Recomendado:</strong> O Gemini 2.0 Flash possui processamento nativo de imagens de alta velocidade para os comprovantes.
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Chave de API do Gemini</label>
                  <div className="relative">
                    <Key className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder={settings.gemini_key ? "Configurada (digite para alterar)" : "Digite sua Gemini API Key"}
                      value={settings.gemini_key === "SUA_CHAVE_GEMINI_AQUI" ? "" : settings.gemini_key}
                      onChange={(e) => setSettings({ ...settings, gemini_key: e.target.value })}
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Crie sua chave gratuitamente em <a href="https://aistudio.google.com/" target="_blank" rel="noreferrer" className="text-emerald-600 font-semibold underline">Google AI Studio</a>.
                  </span>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Modelo Gemini</label>
                  <input
                    type="text"
                    value={settings.gemini_model}
                    onChange={(e) => setSettings({ ...settings, gemini_model: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                  />
                </div>
              </div>
            )}

            {/* OPENAI TAB */}
            {activeTab === "openai" && (
              <div className="space-y-4">
                <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-slate-600 text-[11px] leading-relaxed">
                  Permite escanear via imagem (gpt-4o-mini ou gpt-4o) ou colar texto diretamente.
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Chave de API OpenAI</label>
                  <div className="relative">
                    <Key className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      placeholder={settings.openai_key ? "Configurada (digite para alterar)" : "sk-..."}
                      value={settings.openai_key === "********" ? "" : settings.openai_key}
                      onChange={(e) => setSettings({ ...settings, openai_key: e.target.value })}
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Modelo OpenAI</label>
                  <input
                    type="text"
                    value={settings.openai_model}
                    onChange={(e) => setSettings({ ...settings, openai_model: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                  />
                </div>
              </div>
            )}

            {/* ANTHROPIC TAB */}
            {activeTab === "anthropic" && (
              <div className="space-y-4">
                <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-slate-600 text-[11px] leading-relaxed">
                  Análise nutricional avançada utilizando os modelos Claude. Suporta fotos e texto.
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Chave de API Anthropic</label>
                  <div className="relative">
                    <Key className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      placeholder={settings.anthropic_key ? "Configurada (digite para alterar)" : "sk-ant-..."}
                      value={settings.anthropic_key === "********" ? "" : settings.anthropic_key}
                      onChange={(e) => setSettings({ ...settings, anthropic_key: e.target.value })}
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Modelo Anthropic</label>
                  <input
                    type="text"
                    value={settings.anthropic_model}
                    onChange={(e) => setSettings({ ...settings, anthropic_model: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                  />
                </div>
              </div>
            )}

            {/* LM STUDIO TAB */}
            {activeTab === "lmstudio" && (
              <div className="space-y-4">
                <div className="p-3 bg-violet-50/50 border border-violet-100/50 rounded-xl text-violet-800 text-[11px] leading-relaxed">
                  Execute sua IA localmente e de forma privada. Ideal para Llama 3, Mistral, Qwen ou Phi.
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">URL do Servidor Local</label>
                  <input
                    type="text"
                    value={settings.lmstudio_url}
                    onChange={(e) => setSettings({ ...settings, lmstudio_url: e.target.value })}
                    placeholder="http://192.168.0.6:1234"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-violet-400 font-mono"
                  />
                </div>
                
                <div className="grid grid-cols-3 gap-3 items-end">
                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Modelo do LM Studio</label>
                    <input
                      type="text"
                      value={settings.lmstudio_model}
                      onChange={(e) => setSettings({ ...settings, lmstudio_model: e.target.value })}
                      placeholder="local-model"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-violet-400 font-mono"
                    />
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={testLMStudioConnection}
                      disabled={testLoading}
                      className="w-full flex items-center justify-center gap-1 px-3 py-2 border-2 border-violet-500 bg-violet-50 hover:bg-violet-100 text-violet-700 rounded-lg text-xs font-bold transition disabled:opacity-50 h-9 shrink-0 cursor-pointer"
                    >
                      {testLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Play className="h-3 w-3 fill-violet-700" />
                      )}
                      <span>Testar Conexão</span>
                    </button>
                  </div>
                </div>

                {/* Connection results feedback */}
                {testResult && (
                  <div className={`p-3.5 border rounded-xl flex items-start space-x-2 text-xs animate-fade-in
                    ${testResult.success
                      ? "bg-emerald-50 border-emerald-250 text-emerald-800"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                    }`}
                  >
                    {testResult.success ? (
                      <Check className="h-4.5 w-4.5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="h-4.5 w-4.5 text-rose-500 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1">
                      <p className="font-bold">{testResult.message || (testResult.success ? "Conectado!" : "Erro ao Conectar")}</p>
                      {testResult.error && <p className="text-[10px] text-rose-600 mt-0.5 leading-relaxed">{testResult.error}</p>}
                      {testResult.models && testResult.models.length > 0 && (
                        <div className="mt-2 text-[10px] bg-white/70 border border-emerald-100 p-2 rounded-lg">
                          <span className="font-semibold text-emerald-950">Modelos carregados no servidor:</span>
                          <ul className="list-disc list-inside mt-1 font-mono text-[9px] text-emerald-900 space-y-0.5">
                            {testResult.models.map((m) => (
                              <li key={m}>{m}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                )}

              </div>
            )}

          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 border-t border-slate-100 bg-[#F8FAFC] flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-medium">
              Provedor ativo atual: <strong className="uppercase font-extrabold text-slate-600">{activeTab}</strong>
            </span>
            <div className="flex space-x-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 transition"
              >
                Voltar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm disabled:opacity-50 shrink-0"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : saveSuccess ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{saveSuccess ? "Salvo!" : "Salvar Configurações"}</span>
              </button>
            </div>
          </div>

        </form>

      </div>
    </div>
  );
}
