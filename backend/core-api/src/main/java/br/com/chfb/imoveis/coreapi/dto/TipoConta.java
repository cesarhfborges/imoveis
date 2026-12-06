package br.com.chfb.imoveis.coreapi.dto;

/**
 * Tipo de conta, para a administração separar as pessoas em telas diferentes (cada conta está em uma só):
 * ADMIN (tem o papel ADMIN), ANUNCIANTE (corretor ou imobiliária, sem ser admin) e CLIENTE (os demais).
 */
public enum TipoConta {
    CLIENTE,
    ANUNCIANTE,
    ADMIN
}
