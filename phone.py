"""Opt-in second listener for one trusted private IPv4 network."""
import ipaddress, socket, server

def is_lan(addr):
    return any(ipaddress.ip_address(addr) in ipaddress.ip_network(net) for net in
               ['10.0.0.0/8','172.16.0.0/12','192.168.0.0/16'])

if __name__=='__main__':
    print('手机独立使用请打开云端版，不需要运行此窗口。')
    print('以下仅适用于本机版局域网连接。')
    server.init()
    ips=list(dict.fromkeys(a[4][0] for a in socket.getaddrinfo(socket.gethostname(),None,socket.AF_INET) if is_lan(a[4][0])))
    if not ips:
        raise SystemExit('没有检测到局域网地址，请连接家庭 Wi-Fi 后重试。')
    for i,ip in enumerate(ips):
        print(i+1,ip)
    ip=ips[int(input('选择与手机处在同一网络的地址编号（默认为 1）：') or '1')-1] if len(ips)>1 else ips[0]
    print('此模式通过 HTTP 在该局域网共享服务，请仅在自己信任的网络使用。')
    print('手机打开 http://'+ip+':7837/ 并登录同一个拾题账号。')
    print('关闭此窗口即停止局域网服务。')
    server.ThreadingHTTPServer((ip,7837),server.Handler).serve_forever()
