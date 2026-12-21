/* Example independent program module: use JSON input without any system imports. */
static int has(const char *s,int n,const char *needle,int m){for(int i=0;i+m<=n;i++){int j=0;while(j<m&&s[i+j]==needle[j])j++;if(j==m)return 1;}return 0;}
__attribute__((export_name("run"))) int run(const char *input,int length,char *out,int cap){
 const char *answer="[{\"op\":\"report\",\"message\":\"Independent program ran\"}]";
 const char phase[]="\"phase\":\"generate\"",enabled[]="\"visible\":true";
 if(has(input,length,phase,sizeof(phase)-1)&&has(input,length,enabled,sizeof(enabled)-1))answer="[{\"op\":\"emit-json\",\"scope\":\"public\",\"name\":\"computed.json\",\"fields\":[\"message\"]},{\"op\":\"emit-json\",\"scope\":\"public\",\"name\":\"computed-value.json\",\"value\":{\"score\":42}},{\"op\":\"report\",\"message\":\"Computed public output\"}]";
 int i=0;while(answer[i]){if(i>=cap)return -1;out[i]=answer[i];i++;}return i;
}
