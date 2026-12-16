# Carômetro escolar

Carômetro é uma ferramenta simples para organizar visualmente os alunos de uma escola por ano, período e turma. Cada cadastro pode ter uma foto, facilitando a consulta e a identificação dos estudantes.

## Recursos

- Cadastrar alunos por ano, período e turma.
- Adicionar, trocar ou remover fotos. As imagens são otimizadas no próprio navegador.
- Pesquisar alunos pelo nome, editar cadastros e remover registros.
- Imprimir o carômetro ou salvar a impressão como PDF pelo navegador.
- Exportar e importar uma cópia de segurança no formato JSON para guardar ou transferir os cadastros.

## Como usar

### Arquivo único

Abra `Carometro_para_compartilhar.html` no navegador. Esse arquivo reúne a página, os estilos, as funções e o avatar padrão, sem precisar dos outros arquivos do projeto. Para compartilhar o aplicativo, envie esse arquivo.

### Projeto completo

Abra `index.html` em um navegador moderno. Se o navegador restringir o armazenamento ao abrir arquivos diretamente, sirva a pasta com um servidor local e acesse o endereço indicado por ele.

## Onde os dados ficam

Os cadastros e as fotos ficam no armazenamento local do navegador, neste dispositivo. O Carômetro não sincroniza os dados entre pessoas ou dispositivos. Use **Baixar backup** antes de trocar de navegador ou dispositivo e **Importar backup** para restaurar os cadastros.

Cada pessoa que receber o arquivo HTML começará com sua própria lista. O arquivo compartilhado contém o aplicativo, mas não inclui os cadastros salvos no seu navegador.

## Organização do projeto

```text
.
├── index.html
├── Carometro_para_compartilhar.html
└── src
    ├── estilo.css
    ├── script.js
    └── img
        ├── avatar.jpg
        └── Upload.png
```

## Tecnologias

HTML, CSS e JavaScript, sem dependências externas. O armazenamento é feito com IndexedDB; o navegador fornece a impressão e a opção de salvar como PDF.
