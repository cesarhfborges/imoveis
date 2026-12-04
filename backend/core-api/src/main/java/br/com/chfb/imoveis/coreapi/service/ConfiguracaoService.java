package br.com.chfb.imoveis.coreapi.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.chfb.imoveis.coreapi.dto.ConfiguracaoDto;
import br.com.chfb.imoveis.coreapi.dto.ToposSite;
import br.com.chfb.imoveis.coreapi.entity.Configuracao;
import br.com.chfb.imoveis.coreapi.repository.ConfiguracaoRepository;
import br.com.chfb.imoveis.sharedkernel.port.ExibicaoTelefonePolicy;
import br.com.chfb.imoveis.sharedkernel.port.ModeracaoPolicy;
import br.com.chfb.imoveis.sharedkernel.port.RecursosSitePolicy;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

@Service
public class ConfiguracaoService implements ModeracaoPolicy, ExibicaoTelefonePolicy, RecursosSitePolicy {

    private static final Logger log = LoggerFactory.getLogger(ConfiguracaoService.class);

    private final ConfiguracaoRepository repo;
    private final JsonMapper json;

    public ConfiguracaoService(ConfiguracaoRepository repo, JsonMapper json) {
        this.repo = repo;
        this.json = json;
    }

    @Transactional
    public Configuracao atual() {
        return repo.findFirstByOrderByIdAsc().orElseGet(() -> {
            Configuracao c = new Configuracao();
            c.setNomeApp("Imóveis");
            return repo.save(c);
        });
    }

    @Transactional
    public ConfiguracaoDto obter() {
        Configuracao c = atual();
        return ConfiguracaoDto.of(c, topos(c));
    }

    @Transactional
    public ConfiguracaoDto salvar(ConfiguracaoDto dto) {
        Configuracao c = atual();
        dto.aplicar(c);
        if (dto.topos() != null) {
            c.setTopos(json.writeValueAsString(dto.topos()));
        }
        Configuracao salva = repo.save(c);
        return ConfiguracaoDto.of(salva, topos(salva));
    }

    /** Topos gravados em JSON; nulo (aparência padrão) se vazio ou ilegível. */
    private ToposSite topos(Configuracao c) {
        if (c.getTopos() == null || c.getTopos().isBlank()) {
            return null;
        }
        try {
            return json.readValue(c.getTopos(), ToposSite.class);
        } catch (JacksonException e) {
            log.warn("Configuração dos topos ilegível; usando a aparência padrão", e);
            return null;
        }
    }

    @Override
    @Transactional
    public boolean exigeAprovacao() {
        return atual().isModerarAnuncios();
    }

    @Override
    @Transactional
    public Modo telefoneAnunciante() {
        return atual().getTelefoneAnunciante();
    }

    @Override
    @Transactional
    public boolean simulacaoFinanciamento() {
        return atual().isSimulacaoFinanciamento();
    }

    @Override
    @Transactional
    public boolean alertaQuedaPreco() {
        return atual().isAlertaQuedaPreco();
    }

    @Override
    @Transactional
    public boolean vistosRecentes() {
        return atual().isVistosRecentes();
    }

    @Override
    @Transactional
    public boolean relatorioAnuncio() {
        return atual().isRelatorioAnuncio();
    }

    @Override
    @Transactional
    public boolean etapasContatos() {
        return atual().isEtapasContatos();
    }

    @Override
    @Transactional
    public boolean agendamentoVisita() {
        return atual().isAgendamentoVisita();
    }
}
