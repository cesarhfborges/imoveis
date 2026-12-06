package br.com.chfb.imoveis.coreapi.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.chfb.imoveis.coreapi.dto.ContaDtos.ApiTokenCriado;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.ApiTokenDto;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.ApiTokenForm;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.Alteracao;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.DetalhesAuditoria;
import br.com.chfb.imoveis.coreapi.entity.ApiToken;
import br.com.chfb.imoveis.coreapi.entity.EventoConta;
import br.com.chfb.imoveis.coreapi.entity.Usuario;
import br.com.chfb.imoveis.coreapi.repository.ApiTokenRepository;
import br.com.chfb.imoveis.coreapi.repository.UsuarioRepository;
import br.com.chfb.imoveis.sharedkernel.exception.BusinessException;
import br.com.chfb.imoveis.sharedkernel.exception.ForbiddenException;
import br.com.chfb.imoveis.sharedkernel.exception.NotFoundException;
import br.com.chfb.imoveis.sharedkernel.security.AuthUser;
import br.com.chfb.imoveis.sharedkernel.security.EscoposToken;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;

/** Tokens pessoais para a API aberta. Formato: {@code imv_} + 40 caracteres aleatórios. */
@Service
public class ApiTokenService {

    private static final String PREFIXO = "imv_";
    private static final char[] ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789".toCharArray();

    private final SecureRandom random = new SecureRandom();
    private final ApiTokenRepository tokens;
    private final UsuarioRepository usuarios;
    private final AuditoriaUsuarioService auditoria;

    public ApiTokenService(ApiTokenRepository tokens, UsuarioRepository usuarios, AuditoriaUsuarioService auditoria) {
        this.auditoria = auditoria;
        this.tokens = tokens;
        this.usuarios = usuarios;
    }

    @Transactional(readOnly = true)
    public List<ApiTokenDto> listar(AuthUser u) {
        return tokens.findByUsuarioIdAndRevogadoFalseOrderByCriadoEmDesc(u.id()).stream().map(this::dto).toList();
    }

    /** Escopos que o usuário pode dar a um token de cada perfil que ele tem (corretor e/ou administrador). */
    @Transactional(readOnly = true)
    public Map<Perfil, Set<Permissao>> escoposDisponiveis(AuthUser u) {
        Usuario usuario = usuarios.findById(u.id()).orElseThrow(() -> new NotFoundException("Usuário não encontrado"));
        Map<Perfil, Set<Permissao>> m = new EnumMap<>(Perfil.class);
        for (Perfil p : List.of(Perfil.CORRETOR, Perfil.ADMIN)) {
            if (usuario.perfisPermitidos().contains(p)) {
                m.put(p, EscoposToken.disponiveis(p, usuario.permissoesEfetivas()));
            }
        }
        return m;
    }

    /** Troca os escopos de um token; só entre os que o dono pode dar hoje. */
    @Transactional
    public ApiTokenDto alterarEscopos(Long id, Set<Permissao> escopos, AuthUser u) {
        ApiToken t = doDono(id, u);
        if (t.isRevogado()) {
            throw new BusinessException(422, "Este token foi revogado.");
        }
        Set<Permissao> novos = conferirEscopos(t.getUsuario(), t.getPerfil(), escopos);
        Set<Permissao> entram = EnumSet.noneOf(Permissao.class);
        entram.addAll(novos);
        entram.removeAll(t.getEscopos());
        Set<Permissao> saem = EnumSet.noneOf(Permissao.class);
        saem.addAll(t.getEscopos());
        saem.removeAll(novos);
        if (!entram.isEmpty() || !saem.isEmpty()) {
            t.getEscopos().clear();
            t.getEscopos().addAll(novos);
            auditoria.registrar(t.getUsuario(), u, EventoConta.TOKEN_ALTERADO,
                    "Permissões do token \"" + t.getNome() + "\" alteradas", DetalhesAuditoria.permissoes(entram, saem));
        }
        return dto(t);
    }

    private ApiToken doDono(Long id, AuthUser u) {
        ApiToken t = tokens.findById(id).orElseThrow(() -> new NotFoundException("Token não encontrado"));
        if (!t.getUsuario().getId().equals(u.id())) {
            throw new ForbiddenException("Token de outro usuário");
        }
        return t;
    }

    /** Escopos pedidos ⊆ o que o dono pode dar a um token deste perfil (senão 403 com os que sobram). */
    static Set<Permissao> conferirEscopos(Usuario dono, Perfil perfil, Set<Permissao> pedidos) {
        if (pedidos == null || pedidos.isEmpty()) {
            throw new BusinessException("Escolha pelo menos uma permissão para o token");
        }
        Set<Permissao> podem = EscoposToken.disponiveis(perfil, dono.permissoesEfetivas());
        List<String> sobram = pedidos.stream().filter(p -> !podem.contains(p)).map(Enum::name).sorted().toList();
        if (!sobram.isEmpty()) {
            throw new ForbiddenException("Você não pode dar a este token: " + String.join(", ", sobram) + ".");
        }
        return EnumSet.copyOf(pedidos);
    }

    private ApiTokenDto dto(ApiToken t) {
        return ApiTokenDto.of(t, EscoposToken.efetivos(t.getEscopos(), t.getPerfil(), t.getUsuario().permissoesEfetivas()));
    }

    @Transactional
    public ApiTokenCriado criar(ApiTokenForm form, AuthUser u) {
        Usuario usuario = usuarios.findById(u.id()).orElseThrow(() -> new NotFoundException("Usuário não encontrado"));
        if (form.perfil() == Perfil.CLIENTE) {
            throw new ForbiddenException("Tokens de API são exclusivos para corretores e administradores");
        }
        if (!usuario.perfisPermitidos().contains(form.perfil())) {
            throw new ForbiddenException("Você não possui o perfil " + form.perfil());
        }
        Set<Permissao> escopos = conferirEscopos(usuario, form.perfil(), form.escopos());
        String valor = gerar();
        ApiToken t = new ApiToken();
        t.setEscopos(escopos);
        t.setUsuario(usuario);
        t.setNome(form.nome().trim());
        t.setPerfil(form.perfil());
        t.setPrefixo(valor.substring(0, 12));
        t.setTokenHash(hash(valor));
        if (form.validadeDias() != null && form.validadeDias() > 0) {
            t.setExpiraEm(Instant.now().plus(Duration.ofDays(form.validadeDias())));
        }
        ApiToken salvo = tokens.save(t);
        auditoria.registrar(usuario, u, EventoConta.TOKEN_CRIADO, "Token da API \"" + salvo.getNome() + "\" criado",
                new DetalhesAuditoria(List.of(new Alteracao("Nome", null, salvo.getNome()),
                        new Alteracao("Perfil", null, salvo.getPerfil().name()),
                        new Alteracao("Prefixo", null, salvo.getPrefixo() + "…"),
                        new Alteracao("Validade", null, salvo.getExpiraEm() == null ? "Sem validade"
                                : form.validadeDias() + " dias")),
                        escopos.stream().map(Enum::name).sorted().toList(), null, null));
        return new ApiTokenCriado(dto(salvo), valor);
    }

    @Transactional
    public void revogar(Long id, AuthUser u) {
        ApiToken t = doDono(id, u);
        if (!t.isRevogado()) {
            t.setRevogado(true);
            auditoria.registrar(t.getUsuario(), u, EventoConta.TOKEN_REVOGADO,
                    "Token da API \"" + t.getNome() + "\" revogado", null);
        }
    }

    /** Token válido: o usuário (com o perfil do token) e o que o token vale agora (escopos ∩ o que o dono pode). */
    public record TokenValido(AuthUser usuario, Set<Permissao> permissoes) {
    }

    /** Valida o token e devolve o usuário com o perfil do token. */
    @Transactional
    public Optional<TokenValido> autenticar(String valor) {
        if (valor == null || !valor.startsWith(PREFIXO) || valor.length() > 100) {
            return Optional.empty();
        }
        Instant agora = Instant.now();
        return tokens.findByTokenHash(hash(valor))
                .filter(t -> t.valido(agora))
                .filter(t -> t.getUsuario().isAtivo())
                .filter(t -> t.getPerfil() != Perfil.CLIENTE)
                .filter(t -> t.getUsuario().perfisPermitidos().contains(t.getPerfil()))
                .map(t -> {
                    if (t.getUltimoUso() == null || t.getUltimoUso().isBefore(agora.minusSeconds(60))) {
                        t.setUltimoUso(agora);
                    }
                    Usuario us = t.getUsuario();
                    return new TokenValido(new AuthUser(us.getId(), us.getNome(), us.getEmail(), t.getPerfil(), AuthUser.VIA_TOKEN),
                            EscoposToken.efetivos(t.getEscopos(), t.getPerfil(), us.permissoesEfetivas()));
                });
    }

    private String gerar() {
        StringBuilder b = new StringBuilder(PREFIXO);
        for (int i = 0; i < 40; i++) {
            b.append(ALFABETO[random.nextInt(ALFABETO.length)]);
        }
        return b.toString();
    }

    static String hash(String valor) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(valor.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
