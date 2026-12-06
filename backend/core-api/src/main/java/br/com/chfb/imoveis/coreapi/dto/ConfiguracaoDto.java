package br.com.chfb.imoveis.coreapi.dto;

import br.com.chfb.imoveis.coreapi.entity.Configuracao;
import br.com.chfb.imoveis.sharedkernel.port.ExibicaoTelefonePolicy;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Configuração global: identidade, SEO, contato, tema e regras. */
public record ConfiguracaoDto(
        @NotBlank @Size(max = 80) String nomeApp,
        @Size(max = 160) String slogan,
        @Size(max = 500) String logoUrl,
        @Size(max = 500) String logoEscuroUrl,
        @Size(max = 500) String faviconUrl,
        @Size(max = 120) String seoTitulo,
        @Size(max = 300) String seoDescricao,
        @Size(max = 300) String seoPalavrasChave,
        @Size(max = 500) String seoImagemUrl,
        @Size(max = 160) String emailContato,
        @Size(max = 30) String telefoneContato,
        @Size(max = 30) String whatsapp,
        @Size(max = 200) String endereco,
        @Size(max = 200) String instagram,
        @Size(max = 200) String facebook,
        @Size(max = 300) String textoRodape,
        @NotBlank @Pattern(regexp = "Aura|Lara|Nora") String temaPreset,
        @NotBlank @Size(max = 20) String temaPrimaria,
        @Size(max = 20) String temaSurface,
        @NotBlank @Pattern(regexp = "light|dark|auto") String temaModo,
        boolean moderarAnuncios,
        boolean permitirCadastroCorretor,
        boolean abrirAnuncioNovaJanela,
        /** Exibição do telefone do anunciante no site (nulo mantém o valor atual). */
        ExibicaoTelefonePolicy.Modo telefoneAnunciante,
        /** Simulação de financiamento nos anúncios (nulo mantém o valor atual). */
        Boolean simulacaoFinanciamento,
        /** Aviso de queda de preço nos favoritos (nulo mantém o valor atual). */
        Boolean alertaQuedaPreco,
        /** Ficha do imóvel para imprimir (nulo mantém o valor atual). */
        Boolean impressaoAnuncio,
        /** "Remover conta" em Meus dados (nulo mantém o valor atual). */
        Boolean autoExclusaoConta,
        /** Dias entre o pedido de remoção da conta e a remoção definitiva (nulo mantém o valor atual). */
        @Min(1) @Max(90) Integer diasEsperaExclusao,
        /** Histórico de imóveis vistos (nulo mantém o valor atual). */
        Boolean vistosRecentes,
        /** Relatório de cada anúncio para o anunciante (nulo mantém o valor atual). */
        Boolean relatorioAnuncio,
        /** Sitemap e dados estruturados (nulo mantém o valor atual). */
        Boolean sitemapSeo,
        /** Etapas e anotações nos contatos recebidos (nulo mantém o valor atual). */
        Boolean etapasContatos,
        /** Agendamento de visitas (nulo mantém o valor atual). */
        Boolean agendamentoVisita,
        /** Avisos do navegador para as notificações em tempo real (nulo mantém o valor atual). */
        Boolean notificacoesNavegador,
        /** Documentação da API aberta em /api/docs (nulo mantém o valor atual). */
        Boolean documentacaoApi,
        /** Layout padrão dos resultados da busca: LISTA ou GRADE (nulo mantém o valor atual). */
        @Pattern(regexp = "LISTA|GRADE") String layoutBusca,
        /** Aparência das faixas de topo da home e de /anunciar (nulo mantém o valor atual). */
        @Valid ToposSite topos) {

    /** @param topos lido do JSON da coluna pelo service (nulo = aparência padrão) */
    public static ConfiguracaoDto of(Configuracao c, ToposSite topos) {
        return new ConfiguracaoDto(c.getNomeApp(), c.getSlogan(), c.getLogoUrl(), c.getLogoEscuroUrl(),
                c.getFaviconUrl(), c.getSeoTitulo(), c.getSeoDescricao(), c.getSeoPalavrasChave(), c.getSeoImagemUrl(),
                c.getEmailContato(), c.getTelefoneContato(), c.getWhatsapp(), c.getEndereco(), c.getInstagram(),
                c.getFacebook(), c.getTextoRodape(), c.getTemaPreset(), c.getTemaPrimaria(), c.getTemaSurface(),
                c.getTemaModo(), c.isModerarAnuncios(), c.isPermitirCadastroCorretor(),
                c.isAbrirAnuncioNovaJanela(), c.getTelefoneAnunciante(), c.isSimulacaoFinanciamento(),
                c.isAlertaQuedaPreco(), c.isImpressaoAnuncio(), c.isAutoExclusaoConta(), c.getDiasEsperaExclusao(),
                c.isVistosRecentes(), c.isRelatorioAnuncio(), c.isSitemapSeo(), c.isEtapasContatos(),
                c.isAgendamentoVisita(), c.isNotificacoesNavegador(), c.isDocumentacaoApi(), c.getLayoutBusca(), topos);
    }

    /** Aplica os campos simples; {@code topos} é gravado pelo service (precisa do conversor de JSON). */
    public void aplicar(Configuracao c) {
        c.setNomeApp(nomeApp.trim());
        c.setSlogan(slogan);
        c.setLogoUrl(logoUrl);
        c.setLogoEscuroUrl(logoEscuroUrl);
        c.setFaviconUrl(faviconUrl);
        c.setSeoTitulo(seoTitulo);
        c.setSeoDescricao(seoDescricao);
        c.setSeoPalavrasChave(seoPalavrasChave);
        c.setSeoImagemUrl(seoImagemUrl);
        c.setEmailContato(emailContato);
        c.setTelefoneContato(telefoneContato);
        c.setWhatsapp(whatsapp);
        c.setEndereco(endereco);
        c.setInstagram(instagram);
        c.setFacebook(facebook);
        c.setTextoRodape(textoRodape);
        c.setTemaPreset(temaPreset);
        c.setTemaPrimaria(temaPrimaria);
        c.setTemaSurface(temaSurface);
        c.setTemaModo(temaModo);
        c.setModerarAnuncios(moderarAnuncios);
        c.setPermitirCadastroCorretor(permitirCadastroCorretor);
        c.setAbrirAnuncioNovaJanela(abrirAnuncioNovaJanela);
        if (telefoneAnunciante != null) {
            c.setTelefoneAnunciante(telefoneAnunciante);
        }
        if (simulacaoFinanciamento != null) {
            c.setSimulacaoFinanciamento(simulacaoFinanciamento);
        }
        if (alertaQuedaPreco != null) {
            c.setAlertaQuedaPreco(alertaQuedaPreco);
        }
        if (impressaoAnuncio != null) {
            c.setImpressaoAnuncio(impressaoAnuncio);
        }
        if (autoExclusaoConta != null) {
            c.setAutoExclusaoConta(autoExclusaoConta);
        }
        if (diasEsperaExclusao != null) {
            c.setDiasEsperaExclusao(diasEsperaExclusao);
        }
        if (vistosRecentes != null) {
            c.setVistosRecentes(vistosRecentes);
        }
        if (relatorioAnuncio != null) {
            c.setRelatorioAnuncio(relatorioAnuncio);
        }
        if (sitemapSeo != null) {
            c.setSitemapSeo(sitemapSeo);
        }
        if (etapasContatos != null) {
            c.setEtapasContatos(etapasContatos);
        }
        if (agendamentoVisita != null) {
            c.setAgendamentoVisita(agendamentoVisita);
        }
        if (notificacoesNavegador != null) {
            c.setNotificacoesNavegador(notificacoesNavegador);
        }
        if (documentacaoApi != null) {
            c.setDocumentacaoApi(documentacaoApi);
        }
        if (layoutBusca != null) {
            c.setLayoutBusca(layoutBusca);
        }
    }
}
