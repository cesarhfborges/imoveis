package br.com.chfb.imoveis.listing.service;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/** Início do endereço usado para achar imóveis na mesma rua/quadra (relatório do anúncio). */
class PrefixoEnderecoTest {

    @Test
    void cortaNoPrimeiroTrechoComNumero() {
        assertEquals("SHIS QI 11", PainelService.prefixoEndereco("SHIS QI 11 Bloco E"));
        assertEquals("SQS 108", PainelService.prefixoEndereco("SQS 108 Bloco G"));
        assertEquals("RUA 6", PainelService.prefixoEndereco("Rua 6 chacara 270"));
        assertEquals("QD 10", PainelService.prefixoEndereco("Qd, 10, Conjunto B"));
    }

    @Test
    void semNumeroUsaAsDuasPrimeirasPalavras() {
        assertEquals("AVENIDA DAS", PainelService.prefixoEndereco("Avenida das Araucárias"));
        assertEquals("", PainelService.prefixoEndereco("Centro"));
        assertEquals("", PainelService.prefixoEndereco("  "));
        assertEquals("", PainelService.prefixoEndereco(null));
    }
}
