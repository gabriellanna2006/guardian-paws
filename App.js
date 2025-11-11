import { useState, useEffect } from "react";
import "@/App.css";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Shield, Heart, AlertTriangle, CheckCircle2, Clock, LogOut, User, PawPrint } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`; // Linha corrigida: uso de crases (`) para template string

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [showAuth, setShowAuth] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [reports, setReports] = useState([]);
  const [stats, setStats] = useState({ total: 0, pendente: 0, resolvido: 0 });
  
  // Auth form states
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  
  // Report form states
  const [reportForm, setReportForm] = useState({
    animal_type: '',
    location: '',
    description: '',
    severity: 'media',
    is_anonymous: false,
    reporter_name: '',
    reporter_contact: ''
  });

  useEffect(() => {
    if (token) {
      fetchUser();
    }
  }, [token]);

  useEffect(() => {
    if (user) {
      fetchReports();
      fetchStats();
    }
  }, [user]);

  const fetchUser = async () => {
    try {
      const response = await axios.get(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUser(response.data);
    } catch (e) {
      console.error('Error fetching user:', e);
      logout();
    }
  };

  const fetchReports = async () => {
    try {
      const response = await axios.get(`${API}/reports`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setReports(response.data);
    } catch (e) {
      console.error('Error fetching reports:', e);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${API}/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (e) {
      console.error('Error fetching stats:', e);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    try {
      const endpoint = isLogin ? '/auth/login' : '/auth/register';
      const payload = isLogin 
        ? { email: authForm.email, password: authForm.password }
        : authForm;
      
      const response = await axios.post(`${API}${endpoint}`, payload);
      
      setToken(response.data.token);
      localStorage.setItem('token', response.data.token);
      setUser(response.data.user);
      setShowAuth(false);
      setAuthForm({ name: '', email: '', password: '' });
      toast.success(isLogin ? 'Login realizado com sucesso!' : 'Cadastro realizado com sucesso!');
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Erro ao processar requisição');
    }
  };

  const handleAnonymousReport = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/reports/anonymous`, reportForm);
      toast.success('Denúncia anônima enviada com sucesso!');
      setReportForm({
        animal_type: '',
        location: '',
        description: '',
        severity: 'media',
        is_anonymous: true,
        reporter_name: '',
        reporter_contact: ''
      });
    } catch (e) {
      toast.error('Erro ao enviar denúncia');
    }
  };

  const handleLoggedReport = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/reports`, reportForm, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Denúncia enviada com sucesso!');
      setReportForm({
        animal_type: '',
        location: '',
        description: '',
        severity: 'media',
        is_anonymous: false,
        reporter_name: '',
        reporter_contact: ''
      });
      fetchReports();
      fetchStats();
    } catch (e) {
      toast.error('Erro ao enviar denúncia');
    }
  };

  const updateReportStatus = async (reportId, status) => {
    try {
      await axios.patch(`${API}/reports/${reportId}`, { status }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Status atualizado!');
      fetchReports();
      fetchStats();
    } catch (e) {
      toast.error('Erro ao atualizar status');
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    setReports([]);
    toast.success('Logout realizado');
  };

  const getSeverityColor = (severity) => {
    switch(severity) {
      case 'baixa': return 'bg-blue-500';
      case 'media': return 'bg-yellow-500';
      case 'alta': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'pendente': return 'bg-orange-500';
      case 'em_analise': return 'bg-blue-500';
      case 'resolvido': return 'bg-green-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusIcon = (status) => {
    switch(status) {
      case 'pendente': return <Clock className="w-4 h-4" />;
      case 'em_analise': return <AlertTriangle className="w-4 h-4" />;
      case 'resolvido': return <CheckCircle2 className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  // Landing Page
  if (!user && !showAuth) {
    return (
      <div className="landing-page">
        <div className="hero-section">
          <div className="hero-content">
            <div className="hero-icon">
              <PawPrint className="w-16 h-16" />
            </div>
            <h1 className="hero-title">Guardian Paws</h1>
            <p className="hero-subtitle">Plataforma de Denúncia de Maus-Tratos a Animais</p>
            <p className="hero-description">
              Ajude a proteger os animais. Denuncie casos de maus-tratos de forma anônima ou identificada.
              Juntos podemos fazer a diferença.
            </p>
            <div className="hero-buttons">
              <Button 
                data-testid="login-btn"
                size="lg" 
                className="hero-btn hero-btn-primary"
                onClick={() => setShowAuth(true)}
              >
                <User className="w-5 h-5 mr-2" />
                Entrar / Cadastrar
              </Button>
            </div>
          </div>
          
          <div className="hero-image">
            <img 
              src="https://images.unsplash.com/photo-1592664858934-40ca080ab56b?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1ODF8MHwxfHNlYXJjaHwxfHxhbmltYWwlMjBwcm90ZWN0aW9ufGVufDB8fHx8MTc2Mjg2OTU3OXww&ixlib=rb-4.1.0&q=85"
              alt="Animal Protection"
            />
          </div>
        </div>

        <div className="anonymous-section">
          <Card className="anonymous-card">
            <CardHeader>
              <div className="flex items-center gap-3">
                <Shield className="w-8 h-8 text-emerald-400" />
                <div>
                  <CardTitle className="text-2xl">Denúncia Anônima</CardTitle>
                  <CardDescription>Sua identidade será protegida</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <form data-testid="anonymous-report-form" onSubmit={handleAnonymousReport} className="space-y-4">
                <div>
                  <label className="form-label">Tipo de Animal</label>
                  <Input
                    data-testid="animal-type-input"
                    placeholder="Ex: Cachorro, Gato, Cavalo..."
                    value={reportForm.animal_type}
                    onChange={(e) => setReportForm({...reportForm, animal_type: e.target.value})}
                    required
                    className="form-input"
                  />
                </div>
                <div>
                  <label className="form-label">Localização</label>
                  <Input
                    data-testid="location-input"
                    placeholder="Endereço ou local aproximado"
                    value={reportForm.location}
                    onChange={(e) => setReportForm({...reportForm, location: e.target.value})}
                    required
                    className="form-input"
                  />
                </div>
                <div>
                  <label className="form-label">Descrição do Caso</label>
                  <Textarea
                    data-testid="description-input"
                    placeholder="Descreva detalhadamente o que você presenciou..."
                    value={reportForm.description}
                    onChange={(e) => setReportForm({...reportForm, description: e.target.value})}
                    required
                    rows={5}
                    className="form-input"
                  />
                </div>
                <div>
                  <label className="form-label">Gravidade</label>
                  <Select 
                    value={reportForm.severity} 
                    onValueChange={(value) => setReportForm({...reportForm, severity: value})}
                  >
                    <SelectTrigger data-testid="severity-select" className="form-input">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="baixa">Baixa</SelectItem>
                      <SelectItem value="media">Média</SelectItem>
                      <SelectItem value="alta">Alta - Urgente</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button 
                  data-testid="submit-anonymous-report-btn"
                  type="submit" 
                  className="w-full"
                >
                  Enviar Denúncia Anônima
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Auth Modal
  if (showAuth) {
    return (
      <div className="auth-modal-overlay">
        <div className="auth-modal">
          <Card className="w-[400px]">
            <CardHeader>
              <CardTitle>{isLogin ? 'Entrar' : 'Cadastrar'}</CardTitle>
              <CardDescription>
                {isLogin ? 'Acesse sua conta para gerenciar denúncias.' : 'Crie sua conta para começar a ajudar.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAuth} className="space-y-4">
                {!isLogin && (
                  <div>
                    <label className="form-label">Nome</label>
                    <Input
                      data-testid="auth-name-input"
                      type="text"
                      placeholder="Seu nome"
                      value={authForm.name}
                      onChange={(e) => setAuthForm({...authForm, name: e.target.value})}
                      required={!isLogin}
                      className="form-input"
                    />
                  </div>
                )}
                <div>
                  <label className="form-label">Email</label>
                  <Input
                    data-testid="auth-email-input"
                    type="email"
                    placeholder="seu.email@exemplo.com"
                    value={authForm.email}
                    onChange={(e) => setAuthForm({...authForm, email: e.target.value})}
                    required
                    className="form-input"
                  />
                </div>
                <div>
                  <label className="form-label">Senha</label>
                  <Input
                    data-testid="auth-password-input"
                    type="password"
                    placeholder="Sua senha"
                    value={authForm.password}
                    onChange={(e) => setAuthForm({...authForm, password: e.target.value})}
                    required
                    className="form-input"
                  />
                </div>
                <Button 
                  data-testid="auth-submit-btn"
                  type="submit" 
                  className="w-full"
                >
                  {isLogin ? 'Entrar' : 'Cadastrar'}
                </Button>
              </form>
              <div className="mt-4 text-center">
                <Button 
                  data-testid="toggle-auth-mode-btn"
                  variant="link" 
                  onClick={() => setIsLogin(!isLogin)}
                >
                  {isLogin ? 'Não tem conta? Cadastre-se' : 'Já tem conta? Faça login'}
                </Button>
                <Button 
                  data-testid="close-auth-modal-btn"
                  variant="link" 
                  onClick={() => setShowAuth(false)}
                >
                  Fechar
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Logged-in Dashboard
  return (
    <div className="dashboard-page">
      <header className="dashboard-header">
        <div className="flex items-center gap-3">
          <PawPrint className="w-8 h-8 text-primary" />
          <h1 className="text-2xl font-bold">Guardian Paws - Dashboard</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5" />
            <span data-testid="user-name">{user?.name}</span>
          </div>
          <Button 
            data-testid="logout-btn"
            variant="outline" 
            onClick={logout}
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sair
          </Button>
        </div>
      </header>

      <main className="dashboard-main">
        <Tabs defaultValue="reports" className="w-full">
          <TabsList className="grid w-full grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            <TabsTrigger value="reports" data-testid="reports-tab">Minhas Denúncias</TabsTrigger>
            <TabsTrigger value="new-report" data-testid="new-report-tab">Nova Denúncia</TabsTrigger>
            {user?.role === 'admin' && (
              <TabsTrigger value="admin-reports" data-testid="admin-reports-tab">Gerenciar Denúncias</TabsTrigger>
            )}
            {user?.role === 'admin' && (
              <TabsTrigger value="stats" data-testid="stats-tab">Estatísticas</TabsTrigger>
            )}
          </TabsList>

          {/* Minhas Denúncias Tab */}
          <TabsContent value="reports">
            <Card>
              <CardHeader>
                <CardTitle>Minhas Denúncias Registradas</CardTitle>
                <CardDescription>Acompanhe o status das denúncias que você registrou.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {reports.length === 0 ? (
                  <p className="text-center text-gray-500">Você ainda não registrou nenhuma denúncia.</p>
                ) : (
                  reports.filter(r => r.reporter_id === user.id).map((report) => (
                    <div key={report.id} className="report-item">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold">{report.animal_type} - {report.location}</p>
                          <p className="text-sm text-gray-600">{report.description.substring(0, 100)}...</p>
                        </div>
                        <Badge className={getStatusColor(report.status)}>
                          {getStatusIcon(report.status)}
                          {report.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 text-sm mt-2">
                        <Badge variant="secondary" className={getSeverityColor(report.severity)}>
                          Gravidade: {report.severity}
                        </Badge>
                        <span className="text-gray-500">Registrado em: {new Date(report.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Nova Denúncia Tab */}
          <TabsContent value="new-report">
            <Card>
              <CardHeader>
                <CardTitle>Registrar Nova Denúncia</CardTitle>
                <CardDescription>Seus dados serão vinculados à denúncia para acompanhamento.</CardDescription>
              </CardHeader>
              <CardContent>
                <form data-testid="logged-report-form" onSubmit={handleLoggedReport} className="space-y-4">
                  <div>
                    <label className="form-label">Tipo de Animal</label>
                    <Input
                      data-testid="new-report-animal-type-input"
                      placeholder="Ex: Cachorro, Gato, Cavalo..."
                      value={reportForm.animal_type}
                      onChange={(e) => setReportForm({...reportForm, animal_type: e.target.value})}
                      required
                      className="form-input"
                    />
                  </div>
                  <div>
                    <label className="form-label">Localização</label>
                    <Input
                      data-testid="new-report-location-input"
                      placeholder="Endereço ou local aproximado"
                      value={reportForm.location}
                      onChange={(e) => setReportForm({...reportForm, location: e.target.value})}
                      required
                      className="form-input"
                    />
                  </div>
                  <div>
                    <label className="form-label">Descrição do Caso</label>
                    <Textarea
                      data-testid="new-report-description-input"
                      placeholder="Descreva detalhadamente o que você presenciou..."
                      value={reportForm.description}
                      onChange={(e) => setReportForm({...reportForm, description: e.target.value})}
                      required
                      rows={5}
                      className="form-input"
                    />
                  </div>
                  <div>
                    <label className="form-label">Gravidade</label>
                    <Select 
                      value={reportForm.severity} 
                      onValueChange={(value) => setReportForm({...reportForm, severity: value})}
                    >
                      <SelectTrigger data-testid="new-report-severity-select" className="form-input">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="baixa">Baixa</SelectItem>
                        <SelectItem value="media">Média</SelectItem>
                        <SelectItem value="alta">Alta - Urgente</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button 
                    data-testid="submit-logged-report-btn"
                    type="submit" 
                    className="w-full"
                  >
                    Enviar Denúncia
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Gerenciar Denúncias Tab (Admin Only) */}
          {user?.role === 'admin' && (
            <TabsContent value="admin-reports">
              <Card>
                <CardHeader>
                  <CardTitle>Gerenciar Todas as Denúncias</CardTitle>
                  <CardDescription>Visualize e atualize o status de todas as denúncias registradas.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {reports.length === 0 ? (
                    <p className="text-center text-gray-500">Nenhuma denúncia registrada ainda.</p>
                  ) : (
                    reports.map((report) => (
                      <div key={report.id} className="report-item p-4 border rounded-lg shadow-sm">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-bold text-lg">{report.animal_type} - {report.location}</p>
                            <p className="text-sm text-gray-700 mt-1">{report.description}</p>
                            <p className="text-xs text-gray-500 mt-2">
                              Registrado por: {report.reporter_name || 'Anônimo'} ({report.reporter_contact || 'Sem contato'})
                            </p>
                          </div>
                          <Badge className={getStatusColor(report.status)}>
                            {getStatusIcon(report.status)}
                            {report.status.replace('_', ' ')}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-4 text-sm mt-3 pt-3 border-t">
                          <Badge variant="secondary" className={getSeverityColor(report.severity)}>
                            Gravidade: {report.severity}
                          </Badge>
                          <span className="text-gray-500">Registrado em: {new Date(report.created_at).toLocaleDateString()}</span>
                          
                          <Select 
                            value={report.status} 
                            onValueChange={(value) => updateReportStatus(report.id, value)}
                          >
                            <SelectTrigger className="w-[180px]">
                              <SelectValue placeholder="Atualizar Status" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pendente">Pendente</SelectItem>
                              <SelectItem value="em_analise">Em Análise</SelectItem>
                              <SelectItem value="resolvido">Resolvido</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {/* Estatísticas Tab (Admin Only) */}
          {user?.role === 'admin' && (
            <TabsContent value="stats">
              <div className="grid gap-4 md:grid-cols-3">
                <Card data-testid="stat-total">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total de Denúncias</CardTitle>
                    <PawPrint className="w-4 h-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats.total}</div>
                    <p className="text-xs text-muted-foreground">Denúncias registradas no total</p>
                  </CardContent>
                </Card>
                <Card data-testid="stat-pending">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Denúncias Pendentes</CardTitle>
                    <Clock className="w-4 h-4 text-orange-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-orange-500">{stats.pendente}</div>
                    <p className="text-xs text-muted-foreground">Aguardando análise</p>
                  </CardContent>
                </Card>
                <Card data-testid="stat-resolved">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Denúncias Resolvidas</CardTitle>
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-500">{stats.resolvido}</div>
                    <p className="text-xs text-muted-foreground">Casos concluídos</p>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          )}
        </Tabs>
      </main>
    </div>
  );
}

export default App;
