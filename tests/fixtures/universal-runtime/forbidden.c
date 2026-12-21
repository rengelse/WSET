__attribute__((import_module("env"),import_name("network"))) extern int network(void);
__attribute__((export_name("run"))) int run(int a,int b,int c,int d){return network();}
