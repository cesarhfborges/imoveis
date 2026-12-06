package br.com.chfb.imoveis.coreapi.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import br.com.chfb.imoveis.coreapi.dto.ContaDtos.Alteracao;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.DetalhesAuditoria;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.RegistroAuditoriaDto;
import br.com.chfb.imoveis.coreapi.entity.EventoConta;
import br.com.chfb.imoveis.coreapi.entity.OrigemEvento;
import br.com.chfb.imoveis.coreapi.entity.Usuario;
import br.com.chfb.imoveis.coreapi.entity.UsuarioAuditoria;
import br.com.chfb.imoveis.coreapi.repository.UsuarioAuditoriaRepository;
import br.com.chfb.imoveis.sharedkernel.dto.PageResponse;
import br.com.chfb.imoveis.sharedkernel.security.AuthUser;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;
import tools.jackson.databind.json.JsonMapper;

/**
 * Auditoria das contas: grava cada evento (quem fez, de onde, IP, o que mudou) na mesma transação da alteração.
 * Senhas nunca entram nos detalhes, só o fato de terem sido trocadas.
 */
@Service
public class AuditoriaUsuarioService {

    private static final Logger log = LoggerFactory.getLogger(AuditoriaUsuarioService.class);
    /** Textos longos (ex.: "Sobre") são cortados nos detalhes. */
    static final int LIMITE_VALOR = 500;

    private final UsuarioAuditoriaRepository repo;
    private final JsonMapper json;

    public AuditoriaUsuarioService(UsuarioAuditoriaRepository repo, JsonMapper json) {
        this.repo = repo;
        this.json = json;
    }

    /** Feito por alguém logado: origem PROPRIO se for o dono da conta, senão ADMIN. */
    @Transactional
    public void registrar(Usuario alvo, AuthUser autor, EventoConta evento, String resumo, DetalhesAuditoria detalhes) {
        boolean proprio = autor != null && autor.id().equals(alvo.getId());
        gravar(alvo.getId(), autor == null ? null : autor.id(), autor == null ? null : autor.nome(),
                autor == null ? OrigemEvento.SISTEMA : proprio ? OrigemEvento.PROPRIO : OrigemEvento.ADMIN, evento, resumo,
                detalhes);
    }

    /** Feito pelo próprio dono da conta sem sessão ainda (ex.: cadastro pelo site). */
    @Transactional
    public void registrarProprio(Usuario u, EventoConta evento, String resumo, DetalhesAuditoria detalhes) {
        gravar(u.getId(), u.getId(), u.getNome(), OrigemEvento.PROPRIO, evento, resumo, detalhes);
    }

    /** Feito por uma rotina (moderação, tarefa agendada), sem autor. */
    @Transactional
    public void registrarSistema(Usuario u, OrigemEvento origem, EventoConta evento, String resumo,
            DetalhesAuditoria detalhes) {
        gravar(u.getId(), null, null, origem, evento, resumo, detalhes);
    }

    private void gravar(Long usuarioId, Long autorId, String autorNome, OrigemEvento origem, EventoConta evento,
            String resumo, DetalhesAuditoria detalhes) {
        UsuarioAuditoria a = new UsuarioAuditoria();
        a.setUsuarioId(usuarioId);
        a.setAutorId(autorId);
        a.setAutorNome(autorNome == null ? null : cortar(autorNome, 120));
        a.setOrigem(origem);
        a.setEvento(evento);
        a.setResumo(resumo == null ? null : cortar(resumo, 300));
        a.setDetalhes(detalhes == null ? null : json.writeValueAsString(detalhes));
        a.setIp(ipAtual());
        repo.save(a);
    }

    @Transactional(readOnly = true)
    public PageResponse<RegistroAuditoriaDto> listar(Long usuarioId, EventoConta evento, int page, int size) {
        PageRequest pagina = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Order.desc("criadoEm"), Sort.Order.desc("id")));
        var resultado = evento == null ? repo.findByUsuarioId(usuarioId, pagina)
                : repo.findByUsuarioIdAndEvento(usuarioId, evento, pagina);
        return PageResponse.of(resultado, this::dto);
    }

    private RegistroAuditoriaDto dto(UsuarioAuditoria a) {
        return new RegistroAuditoriaDto(a.getId(), a.getCriadoEm(), a.getEvento(), a.getOrigem(), a.getAutorId(),
                a.getAutorNome(), a.getResumo(), a.getIp(), detalhes(a));
    }

    private DetalhesAuditoria detalhes(UsuarioAuditoria a) {
        if (a.getDetalhes() == null || a.getDetalhes().isBlank()) {
            return null;
        }
        try {
            return json.readValue(a.getDetalhes(), DetalhesAuditoria.class);
        } catch (RuntimeException e) {
            log.warn("Detalhes ilegíveis no registro de auditoria {}", a.getId());
            return DetalhesAuditoria.nota("Detalhes indisponíveis.");
        }
    }

    // --------------------------------------------------------------- retrato e diferenças

    /** Os campos do cadastro que entram na auditoria, com o rótulo da tela (a ordem é a da exibição). */
    public static Map<String, String> retrato(Usuario u) {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("Nome", u.getNome());
        m.put("E-mail de acesso", u.getEmail());
        m.put("Tipo de conta", tipoConta(u));
        m.put("Telefone", u.getTelefone());
        m.put("CPF/CNPJ", u.getDocumento());
        m.put("Tipo de anunciante", u.getTipoAnunciante());
        m.put("Razão social", u.getRazaoSocial());
        m.put("CRECI", u.getCreci());
        m.put("UF do CRECI", u.getCreciUf());
        m.put("Cargo", u.getCargo());
        m.put("WhatsApp", u.getWhatsapp());
        m.put("E-mail de contato", u.getEmailContato());
        m.put("Site", u.getSite());
        m.put("Instagram", u.getInstagram());
        m.put("Facebook", u.getFacebook());
        m.put("Sobre", u.getSobre());
        m.put("Regiões de atuação", u.getRegioesAtuacao());
        m.put("Atuando desde", u.getAtuandoDesde() == null ? null : u.getAtuandoDesde().toString());
        m.put("Perfil público", u.isPerfilPublico() ? "Sim" : "Não");
        m.put("Foto", u.getFotoUrl());
        m.put("Capa", u.getCapaUrl());
        m.put("CEP", u.getCep());
        m.put("Logradouro", u.getLogradouro());
        m.put("Número", u.getNumero());
        m.put("Complemento", u.getComplemento());
        m.put("Bairro", u.getBairro());
        m.put("Cidade", u.getCidade());
        m.put("UF", u.getUf());
        m.put("Localização no mapa", u.getLatitude() == null || u.getLongitude() == null ? null
                : u.getLatitude().stripTrailingZeros().toPlainString() + ", "
                        + u.getLongitude().stripTrailingZeros().toPlainString());
        return m;
    }

    /** Campos que mudaram entre dois retratos (vazio e nulo contam como iguais). */
    public static List<Alteracao> diferencas(Map<String, String> antes, Map<String, String> depois) {
        List<Alteracao> lista = new ArrayList<>();
        depois.forEach((campo, novo) -> {
            String velho = normal(antes.get(campo));
            String n = normal(novo);
            if (!Objects.equals(velho, n)) {
                lista.add(new Alteracao(campo, velho == null ? null : cortar(velho, LIMITE_VALOR),
                        n == null ? null : cortar(n, LIMITE_VALOR)));
            }
        });
        return lista;
    }

    /** "Alterou Telefone, Cidade e UF" (até 4 campos; depois "e mais N"). */
    public static String resumoEdicao(List<Alteracao> alteracoes) {
        List<String> campos = alteracoes.stream().map(Alteracao::campo).toList();
        if (campos.size() > 4) {
            return "Alterou " + String.join(", ", campos.subList(0, 4)) + " e mais " + (campos.size() - 4);
        }
        if (campos.size() == 1) {
            return "Alterou " + campos.get(0);
        }
        return "Alterou " + String.join(", ", campos.subList(0, campos.size() - 1)) + " e " + campos.get(campos.size() - 1);
    }

    static String tipoConta(Usuario u) {
        if (u.getPapeis().contains(Perfil.ADMIN)) {
            return "Administrador";
        }
        return u.getPapeis().contains(Perfil.CORRETOR) ? "Anunciante" : "Cliente";
    }

    private static String normal(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }

    private static String cortar(String v, int max) {
        return v.length() <= max ? v : v.substring(0, max - 1) + "…";
    }

    /** IP de quem fez (com o forward-headers-strategy, já é o do visitante atrás do nginx). */
    private static String ipAtual() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes a) {
            String ip = a.getRequest().getRemoteAddr();
            return ip == null ? null : cortar(ip, 64);
        }
        return null;
    }
}
