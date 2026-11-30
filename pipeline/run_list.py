"""Run clean.py or relabel.py on the files in a list (too many for one command line).  python run_list.py clean|relabel <list>"""
import importlib, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

if __name__ == '__main__':
    mod = importlib.import_module(sys.argv[1])
    files = [l.strip() for l in open(sys.argv[2], encoding='utf8') if l.strip()]
    mod.main(files)
