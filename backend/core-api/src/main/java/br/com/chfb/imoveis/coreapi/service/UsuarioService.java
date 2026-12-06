package br.com.chfb.imoveis.coreapi.service;

import java.sql.Date;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.chfb.imoveis.coreapi.dto.ContaDtos.PerfilForm;
import br.com.chfb.imoveis.coreapi.dto.TipoConta;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.SenhaForm;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.UsuarioAdminForm;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.UsuarioDto;
import br.com.chfb.imoveis.coreapi.entity.Usuario;
import br.com.chfb.imoveis.coreapi.repository.UsuarioRepository;
import br.com.chfb.imoveis.listing.dto.PainelAnuncios;
import br.com.chfb.imoveis.listing.service.PainelService;
import br.com.chfb.imoveis.sharedkernel.dto.PageResponse;
import br.com.chfb.imoveis.sharedkernel.exception.BusinessException;
import br.com.chfb.imoveis.sharedkernel.exception.NotFoundException;
import br.com.chfb.imoveis.sharedkernel.port.AnuncianteProvider;
import br.com.chfb.imoveis.sharedkernel.port.UsuarioDiretorio;
import br.com.chfb.imoveis.sharedkernel.port.ContaModeracao;
import br.com.chfb.imoveis.sharedkernel.security.AuthUser;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;
import br.com.chfb.imoveis.coreapi.service.AcessoUsuarios.Acao;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.Alteracao;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.DetalhesAuditoria;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.RegistroAuditoriaDto;
import br.com.chfb.imoveis.coreapi.entity.EventoConta;
import br.com.chfb.imoveis.coreapi.entity.OrigemEvento;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.DadosAdicionais;
import br.com.chfb.imoveis.sharedkernel.util.Digitos;
import br.com.chfb.imoveis.sharedkernel.util.DocumentoFiscal;

@Service
public class UsuarioService implements AnuncianteProvider, UsuarioDiretorio, ContaModeracao {

    private final UsuarioRepository usuarios;
    private final PasswordEncoder encoder;
    private final AuditoriaUsuarioService auditoria;

    public UsuarioService(UsuarioRepository usuarios, PasswordEncoder encoder, AuditoriaUsuarioService auditoria) {
        this.usuarios = usuarios;
        this.encoder = encoder;
        this.auditoria = auditoria;
    }

    // --------------------------------------------------------- AnuncianteProvider

    @Override
    @Transactional(readOnly = true)
    public Optional<AnuncianteInfo> buscar(Long usuarioId) {
        return usuarioId == null ? Optional.empty() : usuarios.findById(usuarioId).map(this::info);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<Long, AnuncianteInfo> buscarTodos(Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return Map.of();
        }
        return usuarios.findAllById(ids).stream().map(this::info)
                .collect(Collectors.toMap(AnuncianteInfo::id, Function.identity()));
    }

    // --------------------------------------------------------- UsuarioDiretorio

    @Override
    @Transactional(readOnly = true)
    public List<Long> administradores() {
        // os avisos (todos de moderação) vão para quem cuida das denúncias
        return usuarios.idsAtivosComPermissao(Perfil.ADMIN, List.of(Permissao.ADMINISTRADOR, Permissao.DENUNCIAS_LIST));
    }

    @Override
    @Transactional(readOnly = true)
    public boolean contaAtiva(Long usuarioId) {
        return usuarioId != null && usuarios.existsByIdAndAtivoTrue(usuarioId);
    }

    // --------------------------------------------------------- ContaModeracao

    @Override
    @Transactional
    public boolean banir(Long usuarioId, String motivo) {
        Usuario u = usuarios.findById(usuarioId).orElse(null);
        if (u == null || !u.isAtivo()) {
            return false;
        }
        u.setAtivo(false);
        u.setBanidoEm(java.time.Instant.now());
        u.setBanidoMotivo(motivo == null ? null : motivo.length() > 300 ? motivo.substring(0, 300) : motivo);
        auditoria.registrarSistema(u, OrigemEvento.MODERACAO, EventoConta.BANIMENTO, "Conta banida pela moderação",
                motivo == null || motivo.isBlank() ? null : DetalhesAuditoria.nota(u.getBanidoMotivo()));
        return true;
    }

    @Override
    @Transactional
    public boolean reativar(Long usuarioId) {
        Usuario u = usuarios.findById(usuarioId).orElse(null);
        if (u == null || u.getBanidoEm() == null) {
            return false;
        }
        u.setAtivo(true);
        u.setBanidoEm(null);
        u.setBanidoMotivo(null);
        auditoria.registrarSistema(u, OrigemEvento.MODERACAO, EventoConta.REATIVACAO,
                "Banimento desfeito pela moderação (julgamento reaberto)", null);
        return true;
    }

    private AnuncianteInfo info(Usuario u) {
        return new AnuncianteInfo(u.getId(), u.getNome(), u.getEmail(), u.getTelefone(), u.getCreci(), u.getFotoUrl(),
                temPerfilPublico(u));
    }

    // ------------------------------------------------------------------ conta

    @Transactional(readOnly = true)
    public Usuario obter(Long id) {
        return usuarios.findById(id).orElseThrow(() -> new NotFoundException("Usuário não encontrado"));
    }

    @Transactional
    public Usuario registrar(String nome, String email, String senha, String telefone, String creci, Perfil tipo) {
        String emailNorm = normalizarEmail(email);
        if (usuarios.existsByEmailIgnoreCase(emailNorm)) {
            throw new BusinessException(409, "Já existe uma conta com este e-mail");
        }
        Usuario u = new Usuario();
        u.setNome(nome.trim());
        u.setEmail(emailNorm);
        u.setSenhaHash(encoder.encode(senha));
        u.setTelefone(telefone);
        u.setCreci(creci);
        // conta de anunciante (corretor/imobiliária) e de cliente são separadas
        u.setPapeis(EnumSet.of(tipo == Perfil.CORRETOR ? Perfil.CORRETOR : Perfil.CLIENTE));
        Usuario salvo = usuarios.save(u);
        auditoria.registrarProprio(salvo, EventoConta.CRIACAO,
                "Cadastro pelo site como " + AuditoriaUsuarioService.tipoConta(salvo).toLowerCase(Locale.ROOT), null);
        return salvo;
    }

    @Transactional
    public UsuarioDto atualizarPerfil(AuthUser auth, PerfilForm form) {
        Usuario u = obter(auth.id());
        Map<String, String> antes = AuditoriaUsuarioService.retrato(u);
        u.setNome(form.nome().trim());
        u.setTelefone(vazioNulo(form.telefone()));
        u.setFotoUrl(vazioNulo(form.fotoUrl()));
        u.setWhatsapp(vazioNulo(form.whatsapp()));
        u.setEmailContato(vazioNulo(form.emailContato()));
        u.setCep(vazioNulo(form.cep()));
        u.setLogradouro(vazioNulo(form.logradouro()));
        u.setNumero(vazioNulo(form.numero()));
        u.setComplemento(vazioNulo(form.complemento()));
        u.setBairro(vazioNulo(form.bairro()));
        u.setCidade(vazioNulo(form.cidade()));
        u.setUf(vazioNulo(form.uf()));
        u.setLatitude(form.latitude());
        u.setLongitude(form.longitude());
        // dados profissionais: só para anunciantes (corretor/imobiliária)
        if (u.getPapeis().contains(Perfil.CORRETOR)) {
            // documento em branco mantém o atual: o anunciante corrige, mas não apaga o CPF/CNPJ
            aplicarDocumento(u, form.tipoAnunciante(), form.documento(), true);
            u.setCreci(vazioNulo(form.creci()));
            u.setCreciUf(vazioNulo(form.creciUf()));
            u.setRazaoSocial("IMOBILIARIA".equals(u.getTipoAnunciante()) ? vazioNulo(form.razaoSocial()) : null);
            u.setSite(vazioNulo(form.site()));
            u.setInstagram(instagram(form.instagram()));
            u.setFacebook(vazioNulo(form.facebook()));
            u.setSobre(vazioNulo(form.sobre()));
            u.setRegioesAtuacao(vazioNulo(form.regioesAtuacao()));
            u.setAtuandoDesde(form.atuandoDesde());
            u.setCapaUrl(vazioNulo(form.capaUrl()));
            // perfil público: só liga (ou continua ligado) com o cadastro completo
            boolean querPublico = form.perfilPublico() == null ? u.isPerfilPublico() : form.perfilPublico();
            if (querPublico) {
                List<String> faltando = pendenciasPerfilPublico(u);
                if (!faltando.isEmpty()) {
                    throw new BusinessException(422, "Para deixar o perfil público, complete: " + String.join(", ", faltando) + ".");
                }
            }
            u.setPerfilPublico(querPublico);
        } else {
            // cliente: CPF opcional (em branco apaga)
            aplicarCpfCliente(u, form.documento());
            u.setPerfilPublico(false);
        }
        registrarEdicao(u, auth, antes);
        return UsuarioDto.of(u);
    }

    /** O perfil aparece no site só para anunciante ativo que ligou o perfil público. */
    public static boolean temPerfilPublico(Usuario u) {
        return u.isAtivo() && u.isPerfilPublico() && u.getPapeis().contains(Perfil.CORRETOR);
    }

    /**
     * O que falta para o anunciante poder ter perfil público: identificação, contato, apresentação,
     * endereço completo e a posição no mapa (o perfil aparece no mapa do diretório).
     */
    public static List<String> pendenciasPerfilPublico(Usuario u) {
        List<String> f = new ArrayList<>();
        if (vazio(u.getFotoUrl())) f.add("foto ou logo");
        if (vazio(u.getNome())) f.add("nome");
        if ("IMOBILIARIA".equals(u.getTipoAnunciante()) && vazio(u.getRazaoSocial())) f.add("razão social");
        if (vazio(u.getCreci()) || vazio(u.getCreciUf())) f.add("CRECI e UF do CRECI");
        if (vazio(u.getTelefone()) && vazio(u.getWhatsapp())) f.add("telefone ou WhatsApp");
        if (vazio(u.getSobre())) f.add("apresentação (Sobre)");
        if (u.getCep() == null || u.getCep().length() != 8) f.add("CEP");
        if (vazio(u.getLogradouro()) || vazio(u.getNumero())) f.add("logradouro e número");
        if (vazio(u.getBairro()) || vazio(u.getCidade()) || vazio(u.getUf())) f.add("bairro, cidade e UF");
        if (u.getLatitude() == null || u.getLongitude() == null) f.add("posição no mapa");
        return f;
    }

    /**
     * Tipo de anunciante e CPF/CNPJ, que precisam combinar: CPF para corretor, CNPJ para imobiliária.
     * Só valida os dígitos quando algo muda, para não travar quem já tem um documento antigo gravado.
     *
     * @param vazioMantem documento em branco mantém o atual (conta) em vez de apagar (admin)
     */
    static void aplicarDocumento(Usuario u, String tipo, String documento, boolean vazioMantem) {
        String novoTipo = tipo != null ? tipo : u.getTipoAnunciante() != null ? u.getTipoAnunciante() : "CORRETOR";
        String doc = Digitos.somente(documento);
        if (doc == null && vazioMantem) {
            doc = u.getDocumento();
        }
        boolean mudou = !Objects.equals(doc, u.getDocumento()) || !Objects.equals(novoTipo, u.getTipoAnunciante());
        if (mudou && doc != null) {
            boolean imobiliaria = "IMOBILIARIA".equals(novoTipo);
            if (imobiliaria ? !DocumentoFiscal.cnpjValido(doc) : !DocumentoFiscal.cpfValido(doc)) {
                throw new BusinessException(imobiliaria ? "CNPJ inválido. Confira os números." : "CPF inválido. Confira os números.");
            }
        }
        u.setTipoAnunciante(novoTipo);
        u.setDocumento(doc);
        if (!"IMOBILIARIA".equals(novoTipo)) {
            u.setRazaoSocial(null);
        }
    }

    /** CPF opcional da conta de cliente: em branco fica sem CPF; só valida os dígitos quando muda. */
    static void aplicarCpfCliente(Usuario u, String documento) {
        String doc = Digitos.somente(documento);
        if (doc != null && !doc.equals(u.getDocumento()) && !DocumentoFiscal.cpfValido(doc)) {
            throw new BusinessException("CPF inválido. Confira os números.");
        }
        u.setDocumento(doc);
    }

    private static boolean vazio(String v) {
        return v == null || v.isBlank();
    }

    private static String vazioNulo(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }

    /** Guarda o usuário do Instagram sem "@" nem o endereço completo. */
    private static String instagram(String v) {
        String s = vazioNulo(v);
        if (s == null) {
            return null;
        }
        s = s.replaceFirst("^(https?://)?(www\\.)?instagram\\.com/", "").replaceFirst("^@", "").replaceAll("/+$", "");
        return s.isBlank() ? null : s;
    }

    @Transactional
    public void trocarSenha(AuthUser auth, SenhaForm form) {
        Usuario u = obter(auth.id());
        if (!encoder.matches(form.senhaAtual(), u.getSenhaHash())) {
            throw new BusinessException(400, "Senha atual incorreta");
        }
        u.setSenhaHash(encoder.encode(form.novaSenha()));
        auditoria.registrar(u, auth, EventoConta.SENHA_ALTERADA, "Senha alterada pelo próprio usuário", null);
    }

    // ------------------------------------------------------------------ admin

    /**
     * @param tipo  quando informado, filtra pelo tipo de conta (e ignora {@code papel})
     * @param ator  permissões efetivas de quem consulta
     */
    @Transactional(readOnly = true)
    public PageResponse<UsuarioDto> buscar(String q, TipoConta tipo, Perfil papel, int page, int size, Set<Permissao> ator) {
        if (tipo != null) {
            AcessoUsuarios.exigir(ator, tipo, Acao.LIST);
        } else {
            // lista misturada (filtro antigo por papel): precisa poder ver todos os tipos
            for (TipoConta t : TipoConta.values()) {
                AcessoUsuarios.exigir(ator, t, Acao.LIST);
            }
        }
        String termo = q == null || q.isBlank() ? "%" : "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
        PageRequest pagina = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by("nome"));
        Page<Usuario> resultado = tipo == null ? usuarios.buscar(termo, papel, pagina) : porTipo(termo, tipo, pagina);
        return PageResponse.of(resultado, UsuarioDto::of);
    }

    @Transactional(readOnly = true)
    public long contarPorTipo(TipoConta tipo) {
        return porTipo("%", tipo, PageRequest.of(0, 1)).getTotalElements();
    }

    private Page<Usuario> porTipo(String termo, TipoConta tipo, Pageable pagina) {
        return switch (tipo) {
            case ADMIN -> usuarios.buscarAdministradores(termo, Perfil.ADMIN, pagina);
            case ANUNCIANTE -> usuarios.buscarAnunciantes(termo, Perfil.CORRETOR, Perfil.ADMIN, pagina);
            case CLIENTE -> usuarios.buscarClientes(termo, Perfil.CORRETOR, Perfil.ADMIN, pagina);
        };
    }

    @Transactional(readOnly = true)
    public UsuarioDto obterPeloAdmin(Long id, Set<Permissao> ator) {
        Usuario u = obter(id);
        AcessoUsuarios.exigir(ator, AcessoUsuarios.tipoDe(u.getPapeis()), Acao.LIST);
        return UsuarioDto.of(u);
    }

    /** Conta criada aqui nasce sem permissões: quem tem ADMINS_PERMISSIONS concede depois. */
    @Transactional
    public UsuarioDto criarPeloAdmin(UsuarioAdminForm form, AuthUser admin, Set<Permissao> ator) {
        AcessoUsuarios.exigir(ator, AcessoUsuarios.tipoDe(form.papeis()), Acao.CREATE);
        if (form.senha() == null || form.senha().isBlank()) {
            throw new BusinessException("Informe uma senha inicial");
        }
        String email = normalizarEmail(form.email());
        if (usuarios.existsByEmailIgnoreCase(email)) {
            throw new BusinessException(409, "Já existe uma conta com este e-mail");
        }
        Usuario u = new Usuario();
        u.setSenhaHash(encoder.encode(form.senha()));
        aplicarAdmin(u, form, email);
        Usuario salvo = usuarios.save(u);
        auditoria.registrar(salvo, admin, EventoConta.CRIACAO, "Conta de " + AuditoriaUsuarioService.tipoConta(salvo)
                .toLowerCase(Locale.ROOT) + " criada pela administração", null);
        return UsuarioDto.of(salvo);
    }

    @Transactional
    public UsuarioDto atualizarPeloAdmin(Long id, UsuarioAdminForm form, AuthUser admin, Set<Permissao> ator) {
        Usuario u = obter(id);
        TipoConta atual = AcessoUsuarios.tipoDe(u.getPapeis());
        TipoConta novo = AcessoUsuarios.tipoDe(form.papeis());
        String email = normalizarEmail(form.email());
        // cada parte com a sua permissão: dados (UPDATE), senha (PASS) e situação (DISABLE)
        if (novo != atual || mudaDados(u, form, email)) {
            AcessoUsuarios.exigir(ator, atual, Acao.UPDATE);
            if (novo != atual) {
                AcessoUsuarios.exigir(ator, novo, Acao.UPDATE);
            }
        } else {
            AcessoUsuarios.exigir(ator, atual, Acao.LIST);
        }
        boolean trocaSenha = form.senha() != null && !form.senha().isBlank();
        if (trocaSenha) {
            AcessoUsuarios.exigir(ator, atual, Acao.PASS);
        }
        if (form.ativo() != u.isAtivo()) {
            AcessoUsuarios.exigir(ator, atual, Acao.DISABLE);
        }
        AcessoUsuarios.exigirSobre(ator, u);
        boolean deixaDeSerAdmin = atual == TipoConta.ADMIN && novo != TipoConta.ADMIN;
        if (deixaDeSerAdmin) {
            // tirar o papel de administrador leva junto todas as permissões
            AcessoUsuarios.exigir(ator, Permissao.ADMINS_PERMISSIONS, "Você não tem permissão para retirar o acesso de um administrador.");
        }
        usuarios.findByEmailIgnoreCase(email).filter(o -> !o.getId().equals(id)).ifPresent(o -> {
            throw new BusinessException(409, "Já existe uma conta com este e-mail");
        });
        if (id.equals(admin.id()) && (!form.papeis().contains(Perfil.ADMIN) || !form.ativo())) {
            throw new BusinessException("Você não pode remover o próprio acesso de administrador");
        }
        if (deixaDeSerAdmin || !form.ativo()) {
            garantirOutroAdministrador(u);
        }
        Map<String, String> antes = AuditoriaUsuarioService.retrato(u);
        boolean estavaAtivo = u.isAtivo();
        aplicarAdmin(u, form, email);
        registrarEdicao(u, admin, antes);
        if (deixaDeSerAdmin && !u.getPermissoes().isEmpty()) {
            registrarPermissoes(u, admin, EnumSet.noneOf(Permissao.class), EnumSet.copyOf(u.getPermissoes()));
            u.getPermissoes().clear();
        }
        if (trocaSenha) {
            u.setSenhaHash(encoder.encode(form.senha()));
            auditoria.registrar(u, admin, EventoConta.SENHA_REDEFINIDA, "Senha redefinida pela administração", null);
        }
        if (estavaAtivo != u.isAtivo()) {
            auditoria.registrar(u, admin, u.isAtivo() ? EventoConta.REATIVACAO : EventoConta.DESATIVACAO,
                    u.isAtivo() ? "Conta reativada pela administração" : "Conta desativada pela administração", null);
        }
        return UsuarioDto.of(u);
    }

    /** O formulário altera algum dado do cadastro (fora senha e situação)? */
    static boolean mudaDados(Usuario u, UsuarioAdminForm f, String email) {
        boolean anunciante = f.papeis().contains(Perfil.CORRETOR);
        boolean basicos = !Objects.equals(f.nome().trim(), u.getNome()) || !Objects.equals(email, u.getEmail())
                || !Objects.equals(Digitos.somente(f.telefone()), u.getTelefone())
                || !Objects.equals(vazioNulo(f.creci()), vazioNulo(u.getCreci()))
                || !Objects.equals(Digitos.somente(f.documento()), u.getDocumento())
                || anunciante && f.tipoAnunciante() != null && !f.tipoAnunciante().equals(u.getTipoAnunciante());
        if (basicos || f.adicionais() == null) {
            return basicos;
        }
        DadosAdicionais a = f.adicionais();
        return !Objects.equals(vazioNulo(a.fotoUrl()), u.getFotoUrl()) || !Objects.equals(vazioNulo(a.cargo()), u.getCargo())
                || !Objects.equals(Digitos.somente(a.whatsapp()), u.getWhatsapp())
                || !Objects.equals(vazioNulo(a.emailContato()), u.getEmailContato())
                || !Objects.equals(vazioNulo(a.sobre()), u.getSobre()) || !Objects.equals(Digitos.somente(a.cep()), u.getCep())
                || !Objects.equals(vazioNulo(a.logradouro()), u.getLogradouro())
                || !Objects.equals(vazioNulo(a.numero()), u.getNumero())
                || !Objects.equals(vazioNulo(a.complemento()), u.getComplemento())
                || !Objects.equals(vazioNulo(a.bairro()), u.getBairro()) || !Objects.equals(vazioNulo(a.cidade()), u.getCidade())
                || !Objects.equals(vazioNulo(a.uf()), u.getUf());
    }

    /** Desativa a conta (os anúncios e o histórico são mantidos). */
    @Transactional
    public void excluir(Long id, AuthUser admin, Set<Permissao> ator) {
        if (id.equals(admin.id())) {
            throw new BusinessException("Você não pode excluir a própria conta");
        }
        Usuario u = obter(id);
        AcessoUsuarios.exigir(ator, AcessoUsuarios.tipoDe(u.getPapeis()), Acao.DISABLE);
        AcessoUsuarios.exigirSobre(ator, u);
        garantirOutroAdministrador(u);
        if (u.isAtivo()) {
            u.setAtivo(false);
            auditoria.registrar(u, admin, EventoConta.DESATIVACAO, "Conta desativada pela administração", null);
        }
    }

    /** Confere a exclusão definitiva (LGPD) antes de o ExclusaoContaService apagar a conta. */
    @Transactional(readOnly = true)
    public void conferirExclusaoDefinitiva(Long id, Set<Permissao> ator) {
        Usuario u = obter(id);
        AcessoUsuarios.exigir(ator, AcessoUsuarios.tipoDe(u.getPapeis()), Acao.DELETE);
        AcessoUsuarios.exigirSobre(ator, u);
        garantirOutroAdministrador(u);
    }

    /** Troca as permissões de um administrador (ver as travas em {@link AcessoUsuarios}). */
    @Transactional
    public UsuarioDto atualizarPermissoes(Long id, Set<Permissao> novas, AuthUser admin, Set<Permissao> ator) {
        Usuario u = obter(id);
        AcessoUsuarios.Diferenca d = AcessoUsuarios.conferirTroca(ator, admin.id(), u, novas);
        if (d.vazia()) {
            return UsuarioDto.of(u);
        }
        if (d.saem().contains(Permissao.ADMINISTRADOR) && !d.resultado().contains(Permissao.ADMINISTRADOR)) {
            garantirOutroAdministrador(u);
        }
        registrarPermissoes(u, admin, d.entram(), d.saem());
        u.getPermissoes().clear();
        u.getPermissoes().addAll(d.resultado());
        return UsuarioDto.of(u);
    }

    /** Histórico da conta (auditoria): quem pode ver a conta vê o histórico dela. */
    @Transactional(readOnly = true)
    public PageResponse<RegistroAuditoriaDto> historico(Long id, EventoConta evento, int page, int size,
            Set<Permissao> ator) {
        Usuario u = obter(id);
        AcessoUsuarios.exigir(ator, AcessoUsuarios.tipoDe(u.getPapeis()), Acao.LIST);
        return auditoria.listar(id, evento, page, size);
    }

    /** Nunca deixar o site sem nenhum ADMINISTRADOR ativo (ninguém mais conseguiria conceder permissões). */
    private void garantirOutroAdministrador(Usuario u) {
        boolean ehMasterAtivo = u.isAtivo() && u.getPapeis().contains(Perfil.ADMIN)
                && u.getPermissoes().contains(Permissao.ADMINISTRADOR);
        if (ehMasterAtivo && usuarios.contarAtivosComPermissao(Perfil.ADMIN, Permissao.ADMINISTRADOR) <= 1) {
            throw new BusinessException(422,
                    "Este é o único administrador com acesso total ativo. Dê acesso total a outro administrador antes.");
        }
    }

    private void registrarPermissoes(Usuario u, AuthUser admin, Set<Permissao> entram, Set<Permissao> saem) {
        List<String> partes = new ArrayList<>();
        if (!entram.isEmpty()) {
            partes.add(entram.size() + (entram.size() == 1 ? " concedida" : " concedidas"));
        }
        if (!saem.isEmpty()) {
            partes.add(saem.size() + (saem.size() == 1 ? " retirada" : " retiradas"));
        }
        auditoria.registrar(u, admin, EventoConta.PERMISSOES, "Permissões: " + String.join(", ", partes),
                DetalhesAuditoria.permissoes(entram, saem));
    }

    /** Uma entrada para os dados alterados e outra, à parte, se o tipo de conta mudou. */
    private void registrarEdicao(Usuario u, AuthUser autor, Map<String, String> antes) {
        List<Alteracao> mudou = AuditoriaUsuarioService.diferencas(antes, AuditoriaUsuarioService.retrato(u));
        List<Alteracao> tipo = mudou.stream().filter(a -> a.campo().equals("Tipo de conta")).toList();
        List<Alteracao> dados = mudou.stream().filter(a -> !a.campo().equals("Tipo de conta")).toList();
        if (!tipo.isEmpty()) {
            Alteracao t = tipo.get(0);
            auditoria.registrar(u, autor, EventoConta.TIPO_CONTA, "Tipo de conta: " + t.antes() + " → " + t.depois(),
                    DetalhesAuditoria.campos(tipo));
        }
        if (!dados.isEmpty()) {
            auditoria.registrar(u, autor, EventoConta.EDICAO, AuditoriaUsuarioService.resumoEdicao(dados),
                    DetalhesAuditoria.campos(dados));
        }
    }

    private void aplicarAdmin(Usuario u, UsuarioAdminForm f, String email) {
        u.setNome(f.nome().trim());
        u.setEmail(email);
        u.setTelefone(f.telefone());
        u.setCreci(f.creci());
        if (f.papeis().contains(Perfil.CORRETOR)) {
            aplicarDocumento(u, f.tipoAnunciante(), f.documento(), false);
        } else {
            // cliente e administrador: CPF opcional (em branco apaga)
            aplicarCpfCliente(u, f.documento());
        }
        if (f.adicionais() != null) {
            DadosAdicionais a = f.adicionais();
            u.setFotoUrl(vazioNulo(a.fotoUrl()));
            u.setCargo(vazioNulo(a.cargo()));
            u.setWhatsapp(vazioNulo(a.whatsapp()));
            u.setEmailContato(vazioNulo(a.emailContato()));
            u.setSobre(vazioNulo(a.sobre()));
            u.setCep(vazioNulo(a.cep()));
            u.setLogradouro(vazioNulo(a.logradouro()));
            u.setNumero(vazioNulo(a.numero()));
            u.setComplemento(vazioNulo(a.complemento()));
            u.setBairro(vazioNulo(a.bairro()));
            u.setCidade(vazioNulo(a.cidade()));
            u.setUf(vazioNulo(a.uf()));
        }
        if (f.ativo() && !u.isAtivo()) {
            // reativar a conta tira o banimento
            u.setBanidoEm(null);
            u.setBanidoMotivo(null);
        }
        u.setAtivo(f.ativo());
        EnumSet<Perfil> papeis = EnumSet.noneOf(Perfil.class);
        papeis.addAll(f.papeis());
        // conta de anunciante não é conta de cliente; as demais sempre têm o papel de cliente
        if (papeis.contains(Perfil.CORRETOR)) {
            papeis.remove(Perfil.CLIENTE);
        } else {
            papeis.add(Perfil.CLIENTE);
        }
        u.getPapeis().clear();
        u.getPapeis().addAll(papeis);
    }

    @Transactional(readOnly = true)
    public long contarPorPapel(Perfil papel) {
        return usuarios.contarPorPapel(papel);
    }

    /** Novos cadastros por dia de {@code inicio} até hoje (dias sem cadastro vêm com zero). */
    @Transactional(readOnly = true)
    public List<PainelAnuncios.PontoDia> cadastrosPorDia(LocalDate inicio) {
        ZoneId fuso = PainelService.FUSO;
        Map<LocalDate, Long> mapa = new HashMap<>();
        for (Object[] l : usuarios.cadastrosPorDia(inicio.atStartOfDay(fuso).toInstant(), fuso.getId())) {
            LocalDate dia = l[0] instanceof Date d ? d.toLocalDate() : (LocalDate) l[0];
            mapa.put(dia, ((Number) l[1]).longValue());
        }
        List<PainelAnuncios.PontoDia> serie = new ArrayList<>();
        for (LocalDate d = inicio; !d.isAfter(LocalDate.now(fuso)); d = d.plusDays(1)) {
            serie.add(new PainelAnuncios.PontoDia(d, mapa.getOrDefault(d, 0L)));
        }
        return serie;
    }

    @Transactional(readOnly = true)
    public long contar() {
        return usuarios.count();
    }

    public static String normalizarEmail(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }
}
