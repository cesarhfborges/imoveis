package br.com.chfb.imoveis.listing.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import br.com.chfb.imoveis.listing.dto.PainelAnuncios.PontoDia;

/**
 * Relatório de um anúncio no período (7, 30 ou 90 dias), comparado com o período anterior e com a média dos outros
 * anúncios ativos do mesmo anunciante.
 *
 * @param periodo      dias do período
 * @param anuncio      dados do anúncio
 * @param resumo       totais do período e do anterior
 * @param comparacao   média dos outros anúncios ativos do anunciante no mesmo período (nula se ele não tiver outros)
 * @param visitasPorDia, contatosPorDia, favoritosPorDia séries diárias contínuas do período
 * @param precos       mudanças de preço, da mais recente para a mais antiga
 * @param funil        do interesse ao fechamento, no período
 * @param mercado      anúncios ativos parecidos (mesmo tipo e finalidade na região); nulo se não houver nenhum
 * @param qualidade    nota do anúncio (0 a 100) com o que falta preencher
 * @param clientesLogados clientes logados que abriram o anúncio no período (última vez de cada um)
 */
public record RelatorioAnuncio(int periodo, Anuncio anuncio, Resumo resumo, Comparacao comparacao,
        List<PontoDia> visitasPorDia, List<PontoDia> contatosPorDia, List<PontoDia> favoritosPorDia,
        List<MudancaPreco> precos, Funil funil, Mercado mercado, Qualidade qualidade, long clientesLogados) {

    /** @param diasNoAr dias desde a criação do anúncio */
    public record Anuncio(Long id, String codigo, String titulo, String status, BigDecimal preco, Instant criadoEm,
            long diasNoAr, long visualizacoesTotal, long favoritosAtuais) {
    }

    public record Resumo(long visitas, long visitasAnterior, long contatos, long contatosAnterior, long favoritos,
            long favoritosAnterior) {
    }

    /** @param anuncios quantos outros anúncios entraram na média */
    public record Comparacao(double mediaVisitas, double mediaContatos, long anuncios) {
    }

    public record MudancaPreco(Instant em, BigDecimal anterior, BigDecimal novo) {
    }

    /**
     * @param agendamentos            visitas presenciais pedidas no período (qualquer situação)
     * @param agendamentosConfirmados dessas, as confirmadas
     * @param etapas                  contatos do período por etapa atual, na ordem do atendimento (todas as etapas)
     */
    public record Funil(long visitas, long favoritos, long contatos, long agendamentos, long agendamentosConfirmados,
            Map<String, Long> etapas) {
    }

    /**
     * Comparação com o mercado: anúncios ativos do mesmo tipo e finalidade no bairro (ou na cidade, quando o bairro
     * tem poucos), sem contar este.
     *
     * @param escopo        BAIRRO ou CIDADE
     * @param regiao        nome da região usada ("Asa Norte, Brasília" ou "Brasília/DF")
     * @param precoM2       preço por m² deste anúncio (nulo sem área útil)
     * @param maisBaratos   quantos dos parecidos custam menos que este
     * @param mediaVisitas  média de visitas dos parecidos no período
     * @param parecidos     os mais parecidos da cidade (proximidade, endereço, áreas, quartos, suítes e vagas)
     * @param precoMedioParecidos   preço médio dos mais parecidos
     * @param precoM2MedioParecidos preço/m² médio dos mais parecidos que têm área útil
     * @param valorEstimado área útil deste anúncio × preço/m² médio dos mais parecidos (nulo sem área)
     */
    public record Mercado(String escopo, String regiao, long anuncios, BigDecimal precoMediano, BigDecimal precoMinimo,
            BigDecimal precoMaximo, BigDecimal precoM2Mediano, BigDecimal precoM2, long maisBaratos, double mediaVisitas,
            List<Parecido> parecidos, BigDecimal precoMedioParecidos, BigDecimal precoM2MedioParecidos,
            BigDecimal valorEstimado) {
    }

    /**
     * Um anúncio ativo parecido com este.
     *
     * @param distanciaKm distância pelo mapa (nula se algum dos dois não tem coordenadas)
     * @param mesmaRua    mesmo início de endereço (ex.: "SHIS QI 11", "Rua 6")
     * @param semelhanca  0 a 100 (100 = idêntico nos critérios usados)
     */
    public record Parecido(Long id, String codigo, String titulo, String bairro, String endereco, BigDecimal preco,
            BigDecimal areaUtil, BigDecimal areaTotal, Integer quartos, Integer suites, Integer vagas, BigDecimal precoM2,
            Double distanciaKm, boolean mesmaRua, int semelhanca) {
    }

    /** @param nota percentual de itens atendidos (0 a 100) */
    public record Qualidade(int nota, List<ItemQualidade> itens) {
    }

    /** @param detalhe situação atual e o que fazer (ex.: "Tem 3 fotos; o ideal é 8 ou mais.") */
    public record ItemQualidade(String chave, String rotulo, boolean ok, String detalhe) {
    }
}
